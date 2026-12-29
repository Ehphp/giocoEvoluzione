-- ---------------------------------------------------------------------------
-- Lived evolution: the adaptations brought back to the den decide what the creature becomes.
--
-- Purely additive: two new tables and five functions. bank_survival_energy and
-- open_evolution_track_with_energy stay as they are and are called from here, so ceilings, price and
-- locks keep one definition and an older app keeps working.
--
-- A forged run can only push a creature towards another part of its own body, so marks need no ceiling
-- beyond the three adaptations a run allows.
-- ---------------------------------------------------------------------------

begin;

create table if not exists public.creature_adaptation_marks (
  creature_id uuid not null references public.player_creatures(id) on delete cascade,
  adaptation text not null,
  marks integer not null default 0 check (marks >= 0),
  last_marked_at timestamptz not null default clock_timestamp(),
  primary key (creature_id, adaptation)
);

-- What an evolution grew out of, strongest first. Read by the generator and, for ever after, by the forest.
create table if not exists public.creature_lived_evolutions (
  track_id uuid primary key references public.creature_visual_progress_tracks(id) on delete cascade,
  creature_id uuid not null references public.player_creatures(id) on delete cascade,
  adaptations text[] not null check (cardinality(adaptations) >= 1),
  created_at timestamptz not null default now()
);

create index if not exists creature_lived_evolutions_creature_idx
  on public.creature_lived_evolutions (creature_id);

alter table public.creature_adaptation_marks enable row level security;
alter table public.creature_lived_evolutions enable row level security;
revoke all on table public.creature_adaptation_marks from public, anon, authenticated;
revoke all on table public.creature_lived_evolutions from public, anon, authenticated;
grant select on table public.creature_lived_evolutions to service_role;

-- The part of the body an adaptation belongs to, or null for a name nobody knows.
create or replace function public.survival_adaptation_target(p_adaptation text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_adaptation
    when 'LONG_LEGS' then 'LIMBS_AND_FEET'
    when 'LONG_TAIL' then 'TAIL'
    when 'HORNS' then 'HEAD_AND_CROWN'
    when 'STRONG_JAWS' then 'HEAD_AND_CROWN'
    when 'KEEN_EARS' then 'HEAD_AND_CROWN'
    when 'WIDE_EYES' then 'HEAD_AND_CROWN'
    when 'BIG_LUNGS' then 'BODY_SHAPE'
    when 'LARGE' then 'BODY_SHAPE'
    when 'SMALL' then 'BODY_SHAPE'
    when 'FAT' then 'BODY_SHAPE'
    when 'MIXED_STOMACH' then 'BODY_SHAPE'
    when 'ARMOR' then 'DORSAL_STRUCTURES'
    when 'CAMOUFLAGE' then 'SKIN_AND_COVERING'
  end
$$;

-- The part with most marks and what marked it, strongest first. A tie goes to the latest mark.
create or replace function public.creature_evolving_part(p_creature_id uuid)
returns table (target text, adaptations text[])
language sql
stable
set search_path = public
as $$
  select public.survival_adaptation_target(m.adaptation),
    array_agg(m.adaptation order by m.marks desc, m.last_marked_at desc, m.adaptation)
  from public.creature_adaptation_marks m
  where m.creature_id = p_creature_id and m.marks > 0
  group by 1
  order by sum(m.marks) desc, max(m.last_marked_at) desc, 1
  limit 1
$$;

-- Banks a run: its energy as before, plus the marks of the adaptations that made it home.
create or replace function public.bank_survival_run(
  p_run_id uuid,
  p_amount integer,
  p_creature_id uuid,
  p_adaptations text[]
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
  v_adaptation text;
  v_marked_at timestamptz := clock_timestamp();
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  -- Two sendings of the same run must not both find it new.
  perform pg_advisory_xact_lock(hashtextextended('survival-run:' || v_profile_id::text, 0));
  v_is_new := not exists (
    select 1 from public.survival_energy_deposits where profile_id = v_profile_id and run_id = p_run_id
  );
  v_result := public.bank_survival_energy(p_run_id, p_amount);

  -- A creature that is gone, or a name nobody knows, never costs the player the energy.
  if v_is_new and exists (
    select 1 from public.player_creatures where id = p_creature_id and profile_id = v_profile_id
  ) then
    for v_adaptation in
      select a.name from (
        select name, min(position) as position
        from unnest(p_adaptations) with ordinality as given(name, position)
        where public.survival_adaptation_target(name) is not null
        group by name
      ) a
      order by a.position
      limit 3
    loop
      -- A step apart, so the last one picked wins a tie whatever the clock's resolution.
      v_marked_at := v_marked_at + interval '1 millisecond';
      insert into public.creature_adaptation_marks as m (creature_id, adaptation, marks, last_marked_at)
      values (p_creature_id, v_adaptation, 1, v_marked_at)
      on conflict (creature_id, adaptation)
      do update set marks = m.marks + 1, last_marked_at = v_marked_at;
    end loop;
  end if;

  return v_result;
end;
$$;

-- What the creature is becoming, and which adaptation each of its lived forms came from.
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
        'trackId', l.track_id, 'versionId', t.completed_version_id, 'adaptation', l.adaptations[1]
      ) order by l.created_at)
      from public.creature_lived_evolutions l
      join public.creature_visual_progress_tracks t on t.id = l.track_id
      where l.creature_id = p_creature_id
    ), '[]'::jsonb)
  );
end;
$$;

-- Evolves the part that was lived most. The marks of that part are used up; the others stay, so the
-- creature does not grow the same part for ever.
create or replace function public.open_lived_evolution(p_creature_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile_id uuid := auth.uid();
  v_part record;
  v_energy integer;
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  if not exists (select 1 from public.player_creatures where id = p_creature_id and profile_id = v_profile_id) then
    raise exception 'CREATURE_NOT_OWNED';
  end if;

  -- The same lock as a run being banked, so no mark lands between the choice and its use.
  perform pg_advisory_xact_lock(hashtextextended('survival-run:' || v_profile_id::text, 0));
  select * into v_part from public.creature_evolving_part(p_creature_id);
  if v_part.target is null then raise exception 'ADAPTATION_MARKS_MISSING'; end if;

  v_energy := public.open_evolution_track_with_energy(p_creature_id, v_part.target);

  insert into public.creature_lived_evolutions(track_id, creature_id, adaptations)
  select id, p_creature_id, v_part.adaptations
  from public.creature_visual_progress_tracks
  where creature_id = p_creature_id and profile_id = v_profile_id and status = 'READY';

  delete from public.creature_adaptation_marks
  where creature_id = p_creature_id and public.survival_adaptation_target(adaptation) = v_part.target;

  return v_energy;
end;
$$;

revoke all on function public.survival_adaptation_target(text) from public, anon, authenticated;
revoke all on function public.creature_evolving_part(uuid) from public, anon, authenticated;
revoke all on function public.bank_survival_run(uuid, integer, uuid, text[]) from public, anon;
revoke all on function public.get_creature_becoming(uuid) from public, anon;
revoke all on function public.open_lived_evolution(uuid) from public, anon;
grant execute on function public.bank_survival_run(uuid, integer, uuid, text[]) to authenticated;
grant execute on function public.get_creature_becoming(uuid) to authenticated;
grant execute on function public.open_lived_evolution(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
