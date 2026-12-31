-- ---------------------------------------------------------------------------
-- What a creature eats belongs to it, and its young can eat something else.
--
-- Additive: one column on the cubs, one table, two new functions, and three functions that carry the
-- diet along. Every form that exists becomes an omnivore, the diet a species starts from: a form
-- that was not born in the nest has no row to read, and the column says the same of the others.
--
-- bank_lived_run stays for an older app, which simply does not say what was eaten. Which diet a cub gets is
-- decided by shared/breeding/diet.ts, run by the Edge Function lay-creature-litter.
-- ---------------------------------------------------------------------------

begin;

alter table public.creature_cubs
  add column if not exists diet text not null default 'FORAGER' check (diet in ('GRAZER','FORAGER','HUNTER'));

-- What each form brought home since its last litter.
create table if not exists public.creature_version_food (
  version_id uuid primary key references public.creature_visual_versions(id) on delete cascade,
  plant integer not null default 0 check (plant >= 0),
  meat integer not null default 0 check (meat >= 0),
  updated_at timestamptz not null default clock_timestamp()
);

alter table public.creature_version_food enable row level security;
revoke all on table public.creature_version_food from public, anon, authenticated;

create or replace function public.creature_version_diet(p_version_id uuid)
returns text
language sql
stable
set search_path = public
as $$
  select coalesce((
    select c.diet from public.creature_cubs c
    join public.creature_visual_progress_tracks t on t.id = c.track_id
    where t.completed_version_id = p_version_id
    limit 1
  ), 'FORAGER')
$$;

-- Banks a run as before, then adds what was eaten to the form that played it. Meat is a share of what was
-- accepted, so a run over the ceiling keeps its proportions.
create or replace function public.bank_fed_run(
  p_run_id uuid,
  p_amount integer,
  p_creature_id uuid,
  p_adaptations jsonb,
  p_version_id uuid,
  p_meat integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile_id uuid := auth.uid();
  v_is_new boolean;
  v_result jsonb;
  v_credited integer;
  v_meat integer;
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  -- The lock bank_survival_run takes: held from here, so the run is still new when it looks.
  perform pg_advisory_xact_lock(hashtextextended('survival-run:' || v_profile_id::text, 0));
  v_is_new := not exists (
    select 1 from public.survival_energy_deposits where profile_id = v_profile_id and run_id = p_run_id
  );
  v_result := public.bank_lived_run(p_run_id, p_amount, p_creature_id, p_adaptations);
  v_credited := coalesce((v_result->>'credited')::integer, 0);

  if v_is_new and v_credited > 0 and exists (
    select 1 from public.creature_visual_versions v
    join public.player_creatures c on c.id = v.creature_id
    where v.id = p_version_id and c.id = p_creature_id and c.profile_id = v_profile_id
  ) then
    v_meat := round(v_credited * least(1, greatest(0, coalesce(p_meat, 0))::numeric / greatest(1, p_amount)));
    insert into public.creature_version_food as f (version_id, plant, meat)
    values (p_version_id, v_credited - v_meat, v_meat)
    on conflict (version_id) do update set
      plant = f.plant + excluded.plant, meat = f.meat + excluded.meat, updated_at = clock_timestamp();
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
    'food', coalesce((
      select jsonb_build_object('plant', f.plant, 'meat', f.meat)
      from public.creature_version_food f
      join public.player_creatures p on p.current_visual_version_id = f.version_id
      where p.id = p_creature_id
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
            'dna', c.dna, 'feat', c.feat, 'diet', c.diet
          ) order by c.position)
          from public.creature_cubs c where c.litter_id = l.id and c.track_id is null
        ), '[]'::jsonb)
      )
      from public.creature_litters l where l.creature_id = p_creature_id and l.replaced_at is null
    ),
    'grown', coalesce((
      select jsonb_agg(jsonb_build_object('versionId', t.completed_version_id, 'massKg', c.mass_kg, 'diet', c.diet))
      from public.creature_litters l
      join public.creature_cubs c on c.litter_id = l.id
      join public.creature_visual_progress_tracks t on t.id = c.track_id
      where l.creature_id = p_creature_id and t.completed_version_id is not null
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.get_litter_parent(p_profile_id uuid, p_creature_id uuid)
returns jsonb
language sql
volatile
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'versionId', c.current_visual_version_id,
    'heightMeters', c.height_meters,
    'massKg', (
      select cub.mass_kg from public.creature_cubs cub
      join public.creature_visual_progress_tracks t on t.id = cub.track_id
      where t.completed_version_id = c.current_visual_version_id
    ),
    'forms', coalesce((
      select jsonb_agg(jsonb_build_object(
        'versionNumber', a.version_number, 'evolutionTargetId', a.evolution_target_id,
        'adaptation', (
          select l.adaptations[1] from public.creature_lived_evolutions l
          join public.creature_visual_progress_tracks t on t.id = l.track_id
          where t.completed_version_id = a.version_id
        )
      )) from public.creature_ancestry(p_creature_id) a
    ), '[]'::jsonb),
    'marks', coalesce((
      select jsonb_object_agg(m.adaptation, m.marks)
      from public.creature_adaptation_marks m where m.creature_id = p_creature_id and m.marks > 0
    ), '{}'::jsonb),
    'diet', public.creature_version_diet(c.current_visual_version_id),
    'food', (
      select jsonb_build_object('plant', f.plant, 'meat', f.meat)
      from public.creature_version_food f where f.version_id = c.current_visual_version_id
    ),
    'feats', coalesce((
      select jsonb_agg(distinct m.feat)
      from public.creature_adaptation_marks m
      where m.creature_id = p_creature_id and m.marks > 0 and m.feat is not null
    ), '[]'::jsonb),
    -- Marks left after this moment belong to the next litter.
    'marksReadAt', clock_timestamp()
  )
  from public.player_creatures c
  where c.id = p_creature_id and c.profile_id = p_profile_id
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
  insert into public.creature_cubs(litter_id, position, adaptation, size, is_lived, mass_kg, dna, feat, diet)
  select v_litter_id, cub.position, cub.value->>'adaptation', cub.value->>'size',
    (cub.value->>'isLived')::boolean, (cub.value->>'massKg')::numeric, m.dna, m.feat,
    coalesce(cub.value->>'diet', public.creature_version_diet(p_parent_version_id))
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
  delete from public.creature_version_food
  where version_id = p_parent_version_id and updated_at <= p_marks_read_at;

  return v_energy;
end;
$$;

revoke all on function public.creature_version_diet(uuid) from public, anon, authenticated;
revoke all on function public.bank_fed_run(uuid, integer, uuid, jsonb, uuid, integer) from public, anon;
grant execute on function public.bank_fed_run(uuid, integer, uuid, jsonb, uuid, integer) to authenticated;

notify pgrst, 'reload schema';

commit;
