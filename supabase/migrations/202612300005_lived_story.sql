-- ---------------------------------------------------------------------------
-- The story of an adaptation: the DNA it grew from and the feat that marked it reach the cub.
--
-- Additive: two nullable columns on two tables, one new function, and three functions that carry the
-- columns along. bank_survival_run stays for an older app, which simply brings no story.
--
-- Names are stored as given, within a shape: whoever reads them keeps only the ones it knows.
-- ---------------------------------------------------------------------------

begin;

alter table public.creature_adaptation_marks
  add column if not exists dna text check (dna ~ '^[A-Z_]{1,24}$'),
  add column if not exists feat text check (feat ~ '^[A-Z_]{1,24}$');
alter table public.creature_cubs
  add column if not exists dna text check (dna ~ '^[A-Z_]{1,24}$'),
  add column if not exists feat text check (feat ~ '^[A-Z_]{1,24}$');

-- The generator reads the story of the cub it is drawing.
grant select on table public.creature_cubs to service_role;

-- Banks a run as before, then writes the story beside each mark. A story with a feat is kept until
-- another feat replaces it: a quiet run must not wipe the memorable one.
create or replace function public.bank_lived_run(
  p_run_id uuid,
  p_amount integer,
  p_creature_id uuid,
  p_adaptations jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile_id uuid := auth.uid();
  v_is_new boolean;
  v_given jsonb := case when jsonb_typeof(p_adaptations) = 'array' then p_adaptations else '[]'::jsonb end;
  v_result jsonb;
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  -- The lock bank_survival_run takes: held from here, so the run is still new when it looks.
  perform pg_advisory_xact_lock(hashtextextended('survival-run:' || v_profile_id::text, 0));
  v_is_new := not exists (
    select 1 from public.survival_energy_deposits where profile_id = v_profile_id and run_id = p_run_id
  );
  v_result := public.bank_survival_run(p_run_id, p_amount, p_creature_id, array(
    select item.value->>'mutation' from jsonb_array_elements(v_given) with ordinality as item(value, position)
    where item.value->>'mutation' is not null order by item.position
  ));

  if v_is_new then
    update public.creature_adaptation_marks m
    set dna = story.dna, feat = story.feat
    from (
      select distinct on (item.value->>'mutation') item.value->>'mutation' as adaptation,
        substring(item.value->>'dna' from '^[A-Z_]{1,24}$') as dna,
        substring(item.value->>'feat' from '^[A-Z_]{1,24}$') as feat
      from jsonb_array_elements(v_given) with ordinality as item(value, position)
      order by item.value->>'mutation', item.position
    ) story, public.player_creatures c
    where c.id = p_creature_id and c.profile_id = v_profile_id
      and m.creature_id = c.id and m.adaptation = story.adaptation
      and story.dna is not null and (story.feat is not null or m.feat is null);
  end if;

  return v_result;
end;
$$;

create or replace function public.get_creature_nest(p_creature_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  if not exists (select 1 from public.player_creatures where id = p_creature_id and profile_id = auth.uid()) then
    raise exception 'CREATURE_NOT_OWNED';
  end if;

  return jsonb_build_object(
    'ancestry', coalesce((
      select jsonb_agg(a.version_id order by a.depth) from public.creature_ancestry(p_creature_id) a
    ), '[]'::jsonb),
    'marks', coalesce((
      select jsonb_object_agg(m.adaptation, m.marks)
      from public.creature_adaptation_marks m where m.creature_id = p_creature_id and m.marks > 0
    ), '{}'::jsonb),
    'stories', coalesce((
      select jsonb_object_agg(m.adaptation, jsonb_build_object('dna', m.dna, 'feat', m.feat))
      from public.creature_adaptation_marks m where m.creature_id = p_creature_id and m.marks > 0 and m.dna is not null
    ), '{}'::jsonb),
    'isGrowing', exists (
      select 1 from public.creature_visual_progress_tracks
      where creature_id = p_creature_id and status in ('ACTIVE','READY','GENERATING','POST_PROCESSING','GENERATED')
    ),
    'litter', (
      select jsonb_build_object(
        'id', l.id, 'birth', l.birth, 'parentVersionId', l.parent_version_id,
        'cubs', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', c.id, 'adaptation', c.adaptation, 'size', c.size, 'isLived', c.is_lived, 'massKg', c.mass_kg,
            'dna', c.dna, 'feat', c.feat
          ) order by c.position)
          from public.creature_cubs c where c.litter_id = l.id and c.track_id is null
        ), '[]'::jsonb)
      )
      from public.creature_litters l where l.creature_id = p_creature_id and l.replaced_at is null
    ),
    'grown', coalesce((
      select jsonb_agg(jsonb_build_object('versionId', t.completed_version_id, 'massKg', c.mass_kg))
      from public.creature_litters l
      join public.creature_cubs c on c.litter_id = l.id
      join public.creature_visual_progress_tracks t on t.id = c.track_id
      where l.creature_id = p_creature_id and t.completed_version_id is not null
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.lay_creature_litter(
  p_profile_id uuid,
  p_creature_id uuid,
  p_parent_version_id uuid,
  p_replaced_litter_id uuid,
  p_marks_read_at timestamptz,
  p_birth text,
  p_cubs jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c_price constant integer := 120;
  v_energy integer;
  v_litter_id uuid;
  v_current_id uuid;
begin
  if not exists (select 1 from public.player_creatures where id = p_creature_id and profile_id = p_profile_id) then
    raise exception 'CREATURE_NOT_OWNED';
  end if;
  if jsonb_typeof(p_cubs) is distinct from 'array' or jsonb_array_length(p_cubs) not between 1 and 5 then
    raise exception 'LITTER_INVALID';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('survival-run:' || p_profile_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('visual-track:' || p_creature_id::text, 0));

  if exists (
    select 1 from public.creature_visual_progress_tracks
    where creature_id = p_creature_id and status in ('ACTIVE','READY','GENERATING','POST_PROCESSING','GENERATED')
  ) then raise exception 'VISUAL_TRACK_ALREADY_ACTIVE'; end if;

  select id into v_current_id from public.creature_litters
  where creature_id = p_creature_id and replaced_at is null;
  if v_current_id is distinct from p_replaced_litter_id or not exists (
    select 1 from public.player_creatures where id = p_creature_id and current_visual_version_id = p_parent_version_id
  ) then raise exception 'NEST_CHANGED'; end if;

  update public.survival_energy_wallets
  set energy = energy - c_price, updated_at = timezone('utc', now())
  where profile_id = p_profile_id and energy >= c_price
  returning energy into v_energy;
  if not found then raise exception 'SURVIVAL_ENERGY_NOT_ENOUGH'; end if;

  update public.creature_litters set replaced_at = clock_timestamp() where id = v_current_id;
  insert into public.creature_litters(creature_id, parent_version_id, birth)
  values (p_creature_id, p_parent_version_id, p_birth)
  returning id into v_litter_id;

  -- A cub that takes after its parent's life carries the story of that adaptation too.
  insert into public.creature_cubs(litter_id, position, adaptation, size, is_lived, mass_kg, dna, feat)
  select v_litter_id, cub.position, cub.value->>'adaptation', cub.value->>'size',
    (cub.value->>'isLived')::boolean, (cub.value->>'massKg')::numeric, m.dna, m.feat
  from jsonb_array_elements(p_cubs) with ordinality as cub(value, position)
  left join public.creature_adaptation_marks m
    on (cub.value->>'isLived')::boolean and m.creature_id = p_creature_id and m.marks > 0
    and m.adaptation = cub.value->>'adaptation';
  if exists (
    select 1 from public.creature_cubs
    where litter_id = v_litter_id and public.survival_adaptation_target(adaptation) is null
  ) then raise exception 'LITTER_INVALID'; end if;

  -- What the parent lived went into this litter. What is lived from now on is for the next one.
  delete from public.creature_adaptation_marks
  where creature_id = p_creature_id and last_marked_at <= p_marks_read_at;

  return v_energy;
end;
$$;

create or replace function public.get_creature_becoming(p_creature_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_profile_id uuid := auth.uid();
  v_part record;
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  if not exists (select 1 from public.player_creatures where id = p_creature_id and profile_id = v_profile_id) then
    raise exception 'CREATURE_NOT_OWNED';
  end if;

  select * into v_part from public.creature_evolving_part(p_creature_id);

  return jsonb_build_object(
    'target', v_part.target,
    'adaptations', coalesce(to_jsonb(v_part.adaptations), '[]'::jsonb),
    'forms', coalesce((
      select jsonb_agg(jsonb_build_object(
        'trackId', l.track_id, 'versionId', t.completed_version_id, 'adaptation', l.adaptations[1],
        'dna', cub.dna, 'feat', cub.feat
      ) order by l.created_at)
      from public.creature_lived_evolutions l
      join public.creature_visual_progress_tracks t on t.id = l.track_id
      left join public.creature_cubs cub on cub.track_id = l.track_id
      where l.creature_id = p_creature_id
    ), '[]'::jsonb)
  );
end;
$$;

-- The three replaced functions keep the grants they had.
revoke all on function public.bank_lived_run(uuid, integer, uuid, jsonb) from public, anon;
grant execute on function public.bank_lived_run(uuid, integer, uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
