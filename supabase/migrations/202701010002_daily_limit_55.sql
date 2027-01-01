-- ---------------------------------------------------------------------------
-- Fifty-five cubs a day for each account, instead of twenty-five.
--
-- The same three functions as before with one number changed. The count of the day is untouched, so
-- whoever already raised twenty-five today can go on. Running this twice changes nothing.
-- ---------------------------------------------------------------------------

begin;

create or replace function public.get_survival_wallet()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c_daily_evolutions constant integer := 55;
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
  c_daily_evolutions constant integer := 55;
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

create or replace function public.raise_creature_cub(p_cub_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c_price constant integer := 180;
  c_daily_evolutions constant integer := 55;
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

notify pgrst, 'reload schema';

commit;
