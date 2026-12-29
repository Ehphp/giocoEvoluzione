-- ---------------------------------------------------------------------------
-- The daily ceiling moves from the energy to the evolutions.
--
-- Capping energy threw away whole runs, while the thing that costs money is the generated image. Now
-- every run counts, up to its own limit, and the evolutions paid with energy are ten a day. Energy that
-- cannot be used today waits for tomorrow.
--
-- It also gives back what the old ceiling refused: each deposit recorded what was claimed, so the
-- amount is exact, and running this twice gives nothing twice.
-- ---------------------------------------------------------------------------

begin;

alter table public.survival_energy_wallets
  add column if not exists evolutions_day date,
  add column if not exists evolutions_count integer not null default 0 check (evolutions_count >= 0);

create or replace function public.bank_survival_energy(p_run_id uuid, p_amount integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_run_limit constant integer := 300;
  v_profile_id uuid := auth.uid();
  v_energy integer;
  v_credited integer;
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  if p_run_id is null or p_amount is null or p_amount < 0 then raise exception 'SURVIVAL_ENERGY_INVALID'; end if;

  insert into public.survival_energy_wallets(profile_id) values (v_profile_id) on conflict (profile_id) do nothing;
  -- The wallet row is the lock: the same run sent twice at once must count once.
  select energy into v_energy from public.survival_energy_wallets where profile_id = v_profile_id for update;

  select credited into v_credited
  from public.survival_energy_deposits
  where profile_id = v_profile_id and run_id = p_run_id;
  if found then return jsonb_build_object('energy', v_energy, 'credited', v_credited); end if;

  v_credited := least(p_amount, c_run_limit);

  insert into public.survival_energy_deposits(profile_id, run_id, claimed, credited)
  values (v_profile_id, p_run_id, p_amount, v_credited);

  update public.survival_energy_wallets
  set energy = energy + v_credited, updated_at = timezone('utc', now())
  where profile_id = v_profile_id
  returning energy into v_energy;

  return jsonb_build_object('energy', v_energy, 'credited', v_credited);
end;
$$;

-- What the account holds, and how many evolutions it can still pay for today. The day is the players'.
create or replace function public.get_survival_wallet()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c_daily_evolutions constant integer := 10;
  v_profile_id uuid := auth.uid();
  v_wallet public.survival_energy_wallets%rowtype;
begin
  if v_profile_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;

  select * into v_wallet from public.survival_energy_wallets where profile_id = v_profile_id;

  return jsonb_build_object(
    'energy', coalesce(v_wallet.energy, 0),
    'evolutionsLeft', greatest(0, c_daily_evolutions - case
      when v_wallet.evolutions_day = timezone('Europe/Rome', now())::date then v_wallet.evolutions_count
      else 0
    end)
  );
end;
$$;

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
  c_daily_evolutions constant integer := 10;
  v_profile_id uuid := auth.uid();
  v_today date := timezone('Europe/Rome', now())::date;
  v_wallet public.survival_energy_wallets%rowtype;
  v_used integer;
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

  select * into v_wallet from public.survival_energy_wallets where profile_id = v_profile_id for update;
  if v_wallet.profile_id is null or v_wallet.energy < c_price then raise exception 'SURVIVAL_ENERGY_NOT_ENOUGH'; end if;

  v_used := case when v_wallet.evolutions_day = v_today then v_wallet.evolutions_count else 0 end;
  if v_used >= c_daily_evolutions then raise exception 'SURVIVAL_EVOLUTIONS_LIMIT'; end if;

  update public.survival_energy_wallets
  set energy = energy - c_price,
    evolutions_day = v_today,
    evolutions_count = v_used + 1,
    updated_at = timezone('utc', now())
  where profile_id = v_profile_id;

  insert into public.creature_visual_progress_tracks(
    profile_id, creature_id, visual_trait_id, evolution_target_id, status, progress, target, ready_at
  )
  values (v_profile_id, p_creature_id, null, p_evolution_target_id, 'READY', 1, 1, timezone('utc', now()));

  return v_wallet.energy - c_price;
end;
$$;

-- What the old ceiling refused goes back to its owner.
with refused as (
  select profile_id, run_id, least(claimed, 300) - credited as amount
  from public.survival_energy_deposits
  where credited < least(claimed, 300)
), corrected as (
  update public.survival_energy_deposits d
  set credited = d.credited + r.amount
  from refused r
  where d.profile_id = r.profile_id and d.run_id = r.run_id
  returning d.profile_id, r.amount
)
update public.survival_energy_wallets w
set energy = w.energy + owed.amount, updated_at = timezone('utc', now())
from (select profile_id, sum(amount)::integer as amount from corrected group by profile_id) owed
where w.profile_id = owed.profile_id;

revoke all on function public.get_survival_wallet() from public, anon;
grant execute on function public.get_survival_wallet() to authenticated;

notify pgrst, 'reload schema';

commit;
