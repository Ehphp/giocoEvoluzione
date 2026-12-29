-- The Edge Function delete-creature-lineage checks who owns a lineage before deleting it, reading this
-- table with the service role. It never had the permission, so every deletion stopped there.

grant select on table public.creature_lineages to service_role;
