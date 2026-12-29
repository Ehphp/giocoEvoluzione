-- ---------------------------------------------------------------------------
-- The nest: a species has young, and evolution happens to them.
--
-- Purely additive: two new tables and five functions. Raising a cub opens the same track an evolution
-- did, so generation, adoption and the genealogical tree keep working as they are, and an older app too.
--
-- What is born is decided by shared/breeding, run by the Edge Function lay-creature-litter. The database
-- owns prices, limits and order, never the odds.
-- ---------------------------------------------------------------------------

begin;

create table if not exists public.creature_litters (
  id uuid primary key default gen_random_uuid(),
  creature_id uuid not null references public.player_creatures(id) on delete cascade,
  parent_version_id uuid not null references public.creature_visual_versions(id) on delete cascade,
  birth text not null check (birth in ('EGGS', 'LIVE')),
  created_at timestamptz not null default clock_timestamp(),
  -- Set when the next litter comes: the cubs nobody raised leave the nest.
  replaced_at timestamptz
);

create unique index if not exists creature_litters_one_in_the_nest_idx
  on public.creature_litters (creature_id) where replaced_at is null;

create table if not exists public.creature_cubs (
  id uuid primary key default gen_random_uuid(),
  litter_id uuid not null references public.creature_litters(id) on delete cascade,
  position integer not null check (position between 1 and 5),
  adaptation text not null,
  size text not null check (size in ('SMALLER', 'SAME', 'LARGER')),
  is_lived boolean not null,
  mass_kg numeric not null check (mass_kg between 2 and 600),
  -- The growth it was raised with. Its completed version is the grown cub.
  track_id uuid unique references public.creature_visual_progress_tracks(id) on delete cascade,
  unique (litter_id, position),
  unique (litter_id, adaptation)
);

alter table public.creature_litters enable row level security;
alter table public.creature_cubs enable row level security;
revoke all on table public.creature_litters from public, anon, authenticated;
revoke all on table public.creature_cubs from public, anon, authenticated;

-- The active form and its ancestors, nearest first. Brothers and other branches are not in it.
create or replace function public.creature_ancestry(p_creature_id uuid)
returns table (version_id uuid, version_number integer, evolution_target_id text, depth integer)
language sql
stable
set search_path = public
as $$
  with recursive ancestry as (
    select v.id, v.previous_version_id, v.version_number,
      coalesce(v.evolution_target_id, v.concept_snapshot->>'evolutionTargetId') as target, 1 as depth
    from public.creature_visual_versions v
    join public.player_creatures c on c.id = v.creature_id and c.current_visual_version_id = v.id
    where v.creature_id = p_creature_id
    union all
    select parent.id, parent.previous_version_id, parent.version_number,
      coalesce(parent.evolution_target_id, parent.concept_snapshot->>'evolutionTargetId'), child.depth + 1
    from public.creature_visual_versions parent
    join ancestry child on child.previous_version_id = parent.id
    where parent.creature_id = p_creature_id and child.depth < 128
  )
  select id, version_number, target, depth from ancestry order by depth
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
    'isGrowing', exists (
      select 1 from public.creature_visual_progress_tracks
      where creature_id = p_creature_id and status in ('ACTIVE','READY','GENERATING','POST_PROCESSING','GENERATED')
    ),
    'litter', (
      select jsonb_build_object(
        'id', l.id, 'birth', l.birth, 'parentVersionId', l.parent_version_id,
        'cubs', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', c.id, 'adaptation', c.adaptation, 'size', c.size, 'isLived', c.is_lived, 'massKg', c.mass_kg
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

-- Everything the rules need to know about a parent. For the Edge Function only.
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
    -- Marks left after this moment belong to the next litter.
    'marksReadAt', clock_timestamp()
  )
  from public.player_creatures c
  where c.id = p_creature_id and c.profile_id = p_profile_id
$$;

-- Pays for a litter and puts it in the nest. The litter it replaces must be the one the player was
-- looking at, so a press sent twice is paid once.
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

  insert into public.creature_cubs(litter_id, position, adaptation, size, is_lived, mass_kg)
  select v_litter_id, cub.position, cub.value->>'adaptation', cub.value->>'size',
    (cub.value->>'isLived')::boolean, (cub.value->>'massKg')::numeric
  from jsonb_array_elements(p_cubs) with ordinality as cub(value, position);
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

-- Pays for a cub to grow and opens the track that draws its portrait. A cub grows out of its own parent:
-- if the player is living as somebody else, the parent comes back first. Nobody leaves the tree.
create or replace function public.raise_creature_cub(p_cub_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c_price constant integer := 180;
  c_daily_evolutions constant integer := 10;
  v_profile_id uuid := auth.uid();
  v_today date := timezone('Europe/Rome', now())::date;
  v_creature public.player_creatures%rowtype;
  v_cub public.creature_cubs%rowtype;
  v_litter public.creature_litters%rowtype;
  v_wallet public.survival_energy_wallets%rowtype;
  v_used integer;
  v_track_id uuid;
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  select p.* into v_creature
  from public.creature_cubs c
  join public.creature_litters l on l.id = c.litter_id
  join public.player_creatures p on p.id = l.creature_id
  where c.id = p_cub_id and p.profile_id = v_profile_id;
  if not found then raise exception 'CUB_NOT_FOUND'; end if;

  perform pg_advisory_xact_lock(hashtextextended('visual-track:' || v_creature.id::text, 0));

  -- Read again behind the lock: a new litter or another press may have come first.
  select * into v_cub from public.creature_cubs where id = p_cub_id for update;
  select * into v_litter from public.creature_litters where id = v_cub.litter_id;
  select * into v_creature from public.player_creatures where id = v_creature.id;

  if exists (
    select 1 from public.creature_visual_progress_tracks
    where creature_id = v_creature.id and status in ('ACTIVE','READY','GENERATING','POST_PROCESSING','GENERATED')
  ) then raise exception 'VISUAL_TRACK_ALREADY_ACTIVE'; end if;
  if v_cub.track_id is not null or v_litter.replaced_at is not null then raise exception 'NEST_CHANGED'; end if;

  select * into v_wallet from public.survival_energy_wallets where profile_id = v_profile_id for update;
  if v_wallet.profile_id is null or v_wallet.energy < c_price then raise exception 'SURVIVAL_ENERGY_NOT_ENOUGH'; end if;
  v_used := case when v_wallet.evolutions_day = v_today then v_wallet.evolutions_count else 0 end;
  if v_used >= c_daily_evolutions then raise exception 'SURVIVAL_EVOLUTIONS_LIMIT'; end if;

  if v_creature.current_visual_version_id is distinct from v_litter.parent_version_id then
    perform public.rollback_creature_visual_version(
      v_profile_id, v_creature.id, v_litter.parent_version_id, v_creature.current_visual_version_id, 'OWNER_CONFIRMED'
    );
  end if;

  update public.survival_energy_wallets
  set energy = energy - c_price, evolutions_day = v_today, evolutions_count = v_used + 1,
    updated_at = timezone('utc', now())
  where profile_id = v_profile_id;

  insert into public.creature_visual_progress_tracks(
    profile_id, creature_id, visual_trait_id, evolution_target_id, status, progress, target, ready_at
  )
  values (
    v_profile_id, v_creature.id, null, public.survival_adaptation_target(v_cub.adaptation), 'READY', 1, 1,
    timezone('utc', now())
  )
  returning id into v_track_id;

  -- Where the generator reads what to draw, and the forest which trait the form gives.
  insert into public.creature_lived_evolutions(track_id, creature_id, adaptations)
  values (v_track_id, v_creature.id, array[v_cub.adaptation]);
  update public.creature_cubs set track_id = v_track_id where id = p_cub_id;

  return v_wallet.energy - c_price;
end;
$$;

revoke all on function public.creature_ancestry(uuid) from public, anon, authenticated;
revoke all on function public.get_creature_nest(uuid) from public, anon;
revoke all on function public.get_litter_parent(uuid, uuid) from public, anon, authenticated;
revoke all on function public.lay_creature_litter(uuid, uuid, uuid, uuid, timestamptz, text, jsonb) from public, anon, authenticated;
revoke all on function public.raise_creature_cub(uuid) from public, anon;
grant execute on function public.get_creature_nest(uuid) to authenticated;
grant execute on function public.raise_creature_cub(uuid) to authenticated;
grant execute on function public.get_litter_parent(uuid, uuid) to service_role;
grant execute on function public.lay_creature_litter(uuid, uuid, uuid, uuid, timestamptz, text, jsonb) to service_role;

notify pgrst, 'reload schema';

commit;
