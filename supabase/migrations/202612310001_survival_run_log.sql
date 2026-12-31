-- ---------------------------------------------------------------------------
-- The log of the runs people play, to judge the balance on them and not only on bots.
--
-- Additive: one table, one function for the players, one view for whoever reads the numbers from the
-- dashboard. The phone tells how a run went, so it can lie: nothing may ever be paid from here.
-- ---------------------------------------------------------------------------

begin;

create table if not exists public.survival_runs (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  run_id uuid not null,
  creature_id uuid references public.player_creatures(id) on delete set null,
  species text not null check (species in ('GRAZER','HUNTER','FORAGER')),
  result text not null check (result in ('RETURNED','DIED','LEFT')),
  killed_by text check (killed_by in ('GRAZER','HUNTER','FORAGER','HUNGER')),
  seconds integer not null check (seconds between 0 and 86400),
  harvest integer not null check (harvest between 0 and 100000),
  saved integer not null check (saved between 0 and harvest),
  kills integer check (kills between 0 and 10000),
  genes jsonb not null check (jsonb_typeof(genes) = 'array' and length(genes::text) <= 500),
  traits jsonb not null check (jsonb_typeof(traits) = 'array' and length(traits::text) <= 1000),
  mass_kg numeric not null check (mass_kg > 0 and mass_kg < 1000000),
  season text not null check (season in ('SPRING','SUMMER','AUTUMN','WINTER')),
  -- Which numbers the run was played with: after a change of balance the old ones must not be mixed in.
  build_id text not null check (length(build_id) between 1 and 40),
  created_at timestamptz not null default now(),
  primary key (profile_id, run_id)
);

create index if not exists survival_runs_daily_idx on public.survival_runs (profile_id, created_at);
create index if not exists survival_runs_creature_idx on public.survival_runs (creature_id);

alter table public.survival_runs enable row level security;
revoke all on table public.survival_runs from public, anon, authenticated;
grant select on table public.survival_runs to service_role;

-- Sent twice it counts once. Only a run that was left can still change: its end may come later.
create or replace function public.log_survival_run(p_run_id uuid, p_run jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c_daily_runs constant integer := 500;
  v_profile_id uuid := auth.uid();
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  -- More than anybody plays: past it the log says nothing and keeps nothing.
  if (
    select count(*) from public.survival_runs
    where profile_id = v_profile_id and created_at > now() - interval '1 day'
  ) >= c_daily_runs then return; end if;

  insert into public.survival_runs as r (
    profile_id, run_id, creature_id, species, result, killed_by, seconds, harvest, saved, kills,
    genes, traits, mass_kg, season, build_id
  )
  values (
    v_profile_id, p_run_id,
    (select id from public.player_creatures where id = (p_run->>'creatureId')::uuid and profile_id = v_profile_id),
    p_run->>'species', p_run->>'result', p_run->>'killedBy', (p_run->>'seconds')::integer,
    (p_run->>'harvest')::integer, (p_run->>'saved')::integer, (p_run->>'kills')::integer,
    p_run->'genes', p_run->'traits', (p_run->>'massKg')::numeric, p_run->>'season', p_run->>'buildId'
  )
  on conflict (profile_id, run_id) do update set
    result = excluded.result, killed_by = excluded.killed_by, seconds = excluded.seconds,
    harvest = excluded.harvest, saved = excluded.saved, kills = excluded.kills,
    genes = excluded.genes, season = excluded.season
  where r.result = 'LEFT' and excluded.seconds >= r.seconds;
end;
$$;

-- One row per diet and build. brought_120_pct is the number `npm run audit:survival` gives for the bots.
create or replace view public.survival_run_report with (security_invoker = true) as
select
  species,
  build_id,
  count(*) as runs,
  count(distinct profile_id) as players,
  round(100.0 * count(*) filter (where result = 'RETURNED') / count(*)) as returned_pct,
  round(100.0 * count(*) filter (where result = 'RETURNED' and harvest >= 120) / count(*)) as brought_120_pct,
  round(100.0 * count(*) filter (where result = 'DIED') / count(*)) as died_pct,
  round(100.0 * count(*) filter (where result = 'LEFT') / count(*)) as left_pct,
  round(avg(harvest)) as average_harvest,
  round(avg(saved)) as average_saved,
  round(avg(seconds)) as average_seconds,
  round(avg(kills), 1) as average_kills,
  count(*) filter (where killed_by = 'HUNTER') as killed_by_hunter,
  count(*) filter (where killed_by = 'GRAZER') as killed_by_grazer,
  count(*) filter (where killed_by = 'FORAGER') as killed_by_forager,
  count(*) filter (where killed_by = 'HUNGER') as killed_by_hunger,
  max(created_at) as last_run_at
from public.survival_runs
group by species, build_id
order by max(created_at) desc, species;

revoke all on table public.survival_run_report from public, anon, authenticated;
grant select on table public.survival_run_report to service_role;

revoke all on function public.log_survival_run(uuid, jsonb) from public, anon;
grant execute on function public.log_survival_run(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
