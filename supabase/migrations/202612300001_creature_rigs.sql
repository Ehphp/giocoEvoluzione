-- ---------------------------------------------------------------------------
-- Where the joints of each creature's drawing are kept, so the vision model is asked once.
--
-- The key is the image: creatures that share a drawing share its joints. Nothing here says whose the
-- creature is, and nobody but the server reads or writes it. Only adds, changes nothing that exists.
-- ---------------------------------------------------------------------------

begin;

create table if not exists public.creature_rigs (
  asset_sha256 text primary key check (asset_sha256 ~ '^[a-f0-9]{64}$'),
  skeleton jsonb,
  model text,
  attempts integer not null default 0 check (attempts >= 0),
  asked_at timestamptz,
  found_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.creature_rigs enable row level security;
revoke all on table public.creature_rigs from public, anon, authenticated;
grant select, insert, update on table public.creature_rigs to service_role;

-- Takes the right to ask, one at a time and three times at most. Returns the number of the attempt, or
-- null when the joints are known, someone is already asking, or the drawing was tried enough.
create or replace function public.claim_creature_rig(p_asset_sha256 text)
returns integer
language sql
security invoker
set search_path = public
as $$
  insert into public.creature_rigs as rig (asset_sha256, attempts, asked_at)
  values (p_asset_sha256, 1, now())
  on conflict (asset_sha256) do update
    set attempts = rig.attempts + 1, asked_at = now()
    where rig.skeleton is null
      and rig.attempts < 3
      and (rig.asked_at is null or rig.asked_at < now() - interval '1 minute')
  returning attempts;
$$;

revoke all on function public.claim_creature_rig(text) from public, anon, authenticated;
grant execute on function public.claim_creature_rig(text) to service_role;

commit;
