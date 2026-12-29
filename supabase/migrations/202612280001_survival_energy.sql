-- ---------------------------------------------------------------------------
-- Survival energy: what a run brings home, and the evolution it pays for.
--
-- Purely additive: two new tables and three functions. Nothing existing is altered, and the wins
-- banked in duels keep opening evolutions through open_evolution_track_from_ready_target.
--
-- A run is played on the phone, so the amount it reports can be forged. Until the simulation is on
-- the server the defence is a ceiling, per run and per day: a forger gets what a tireless player
-- would, and the generation cost it can cause stays bounded.
-- ---------------------------------------------------------------------------

begin;

create table if not exists public.survival_energy_wallets (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  energy integer not null default 0 check (energy >= 0),
  updated_at timestamptz not null default timezone('utc', now())
);

-- One row per run, keyed by the id the phone gave it: a retry after a lost answer credits nothing.
create table if not exists public.survival_energy_deposits (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  run_id uuid not null,
  claimed integer not null check (claimed >= 0),
  credited integer not null check (credited >= 0 and credited <= claimed),
  created_at timestamptz not null default now(),
  primary key (profile_id, run_id)
);

create index if not exists survival_energy_deposits_daily_idx
  on public.survival_energy_deposits (profile_id, created_at);

alter table public.survival_energy_wallets enable row level security;
alter table public.survival_energy_deposits enable row level security;
revoke all on table public.survival_energy_wallets from public, anon, authenticated;
revoke all on table public.survival_energy_deposits from public, anon, authenticated;

create or replace function public.get_survival_energy()
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_profile_id uuid := auth.uid();
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  return coalesce((select energy from public.survival_energy_wallets where profile_id = v_profile_id), 0);
end;
$$;

create or replace function public.bank_survival_energy(p_run_id uuid, p_amount integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_run_limit constant integer := 300;
  c_daily_limit constant integer := 600;
  v_profile_id uuid := auth.uid();
  v_day_start timestamptz := date_trunc('day', timezone('utc', now())) at time zone 'utc';
  v_energy integer;
  v_credited integer;
  v_today integer;
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  if p_run_id is null or p_amount is null or p_amount < 0 then raise exception 'SURVIVAL_ENERGY_INVALID'; end if;

  insert into public.survival_energy_wallets(profile_id) values (v_profile_id) on conflict (profile_id) do nothing;
  -- The wallet row is the lock: two deposits at once must not both fit under the daily limit.
  select energy into v_energy from public.survival_energy_wallets where profile_id = v_profile_id for update;

  select credited into v_credited
  from public.survival_energy_deposits
  where profile_id = v_profile_id and run_id = p_run_id;
  if found then return jsonb_build_object('energy', v_energy, 'credited', v_credited); end if;

  select coalesce(sum(credited), 0) into v_today
  from public.survival_energy_deposits
  where profile_id = v_profile_id and created_at >= v_day_start;

  v_credited := greatest(0, least(p_amount, c_run_limit, c_daily_limit - v_today));

  insert into public.survival_energy_deposits(profile_id, run_id, claimed, credited)
  values (v_profile_id, p_run_id, p_amount, v_credited);

  update public.survival_energy_wallets
  set energy = energy + v_credited, updated_at = timezone('utc', now())
  where profile_id = v_profile_id
  returning energy into v_energy;

  return jsonb_build_object('energy', v_energy, 'credited', v_credited);
end;
$$;

-- Same outcome as open_evolution_track_from_ready_target, paid in energy: a READY track that the
-- existing generate/adopt pipeline takes over unchanged. A failed generation leaves the track READY,
-- so it is retried without paying again.
create or replace function public.open_evolution_track_with_energy(
  p_creature_id uuid,
  p_evolution_target_id text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c_price constant integer := 300;
  v_profile_id uuid := auth.uid();
  v_energy integer;
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  -- The six targets every body plan has; wings and tentacles are not offered to be chosen.
  if p_evolution_target_id is null
    or p_evolution_target_id not in ('TAIL','LIMBS_AND_FEET','HEAD_AND_CROWN','BODY_SHAPE','DORSAL_STRUCTURES','SKIN_AND_COVERING') then
    raise exception 'EVOLUTION_TARGET_INVALID';
  end if;
  if not exists (select 1 from public.player_creatures where id = p_creature_id and profile_id = v_profile_id) then
    raise exception 'CREATURE_NOT_OWNED';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('visual-track:' || p_creature_id::text, 0));

  if exists (
    select 1 from public.creature_visual_progress_tracks
    where creature_id = p_creature_id and status in ('ACTIVE','READY','GENERATING','POST_PROCESSING','GENERATED')
  ) then
    raise exception 'VISUAL_TRACK_ALREADY_ACTIVE';
  end if;

  update public.survival_energy_wallets
  set energy = energy - c_price, updated_at = timezone('utc', now())
  where profile_id = v_profile_id and energy >= c_price
  returning energy into v_energy;
  if not found then raise exception 'SURVIVAL_ENERGY_NOT_ENOUGH'; end if;

  insert into public.creature_visual_progress_tracks(
    profile_id, creature_id, visual_trait_id, evolution_target_id, status, progress, target, ready_at
  )
  values (v_profile_id, p_creature_id, null, p_evolution_target_id, 'READY', 1, 1, timezone('utc', now()));

  return v_energy;
end;
$$;

revoke all on function public.get_survival_energy() from public, anon;
revoke all on function public.bank_survival_energy(uuid, integer) from public, anon;
revoke all on function public.open_evolution_track_with_energy(uuid, text) from public, anon;
grant execute on function public.get_survival_energy() to authenticated;
grant execute on function public.bank_survival_energy(uuid, integer) to authenticated;
grant execute on function public.open_evolution_track_with_energy(uuid, text) to authenticated;

notify pgrst, 'reload schema';

commit;
