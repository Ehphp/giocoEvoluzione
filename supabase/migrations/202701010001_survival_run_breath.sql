-- ---------------------------------------------------------------------------
-- The log of the runs also tells how much breath was left at the end.
--
-- Additive: one column, empty for the runs already logged and for apps not updated yet. The function and the
-- view are the ones of 202612310001 with it added.
-- ---------------------------------------------------------------------------

begin;

alter table public.survival_runs add column if not exists breath integer check (breath between 0 and 100);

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
    profile_id, run_id, creature_id, species, result, killed_by, seconds, harvest, saved, kills, breath,
    genes, traits, mass_kg, season, build_id
  )
  values (
    v_profile_id, p_run_id,
    (select id from public.player_creatures where id = (p_run->>'creatureId')::uuid and profile_id = v_profile_id),
    p_run->>'species', p_run->>'result', p_run->>'killedBy', (p_run->>'seconds')::integer,
    (p_run->>'harvest')::integer, (p_run->>'saved')::integer, (p_run->>'kills')::integer, (p_run->>'breath')::integer,
    p_run->'genes', p_run->'traits', (p_run->>'massKg')::numeric, p_run->>'season', p_run->>'buildId'
  )
  on conflict (profile_id, run_id) do update set
    result = excluded.result, killed_by = excluded.killed_by, seconds = excluded.seconds,
    harvest = excluded.harvest, saved = excluded.saved, kills = excluded.kills, breath = excluded.breath,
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
  max(created_at) as last_run_at,
  -- Under 20 nobody dodges any more: DODGE.staminaCost. Runs logged before breath was are in neither count.
  count(*) filter (where result = 'DIED' and breath is not null) as deaths_with_breath,
  count(*) filter (where result = 'DIED' and breath < 20) as died_breathless,
  count(*) filter (where result = 'DIED' and seconds <= 30) as died_in_30_seconds
from public.survival_runs
group by species, build_id
order by max(created_at) desc, species;

revoke all on table public.survival_run_report from public, anon, authenticated;
grant select on table public.survival_run_report to service_role;

revoke all on function public.log_survival_run(uuid, jsonb) from public, anon;
grant execute on function public.log_survival_run(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
