-- ---------------------------------------------------------------------------
-- New lineages start from the hatchling drawn in the inked style.
--
-- A creature copies its starting image from this catalog when it is born, so changing the row only
-- reaches the ones born from now on. Existing base versions keep their own image: this deliberately
-- does not go through sync_verdant_hatchling_canonical_source, which rewrites them too.
--
-- The PNG must be in Storage before this runs, or new creatures would have no image.
-- ---------------------------------------------------------------------------

begin;

do $$
begin
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'creature-transformation-sources'
      and name = 'verdant-hatchling/1312ccd8235d5b40a2dbf980900c4e074a6f58ae51010c73580c3b7dd043f33c.png'
  ) then
    raise exception 'INKED_HATCHLING_SOURCE_MISSING';
  end if;

  update public.creature_visual_base_asset_catalog
  set asset_path = 'verdant-hatchling/1312ccd8235d5b40a2dbf980900c4e074a6f58ae51010c73580c3b7dd043f33c.png',
      asset_sha256 = '1312ccd8235d5b40a2dbf980900c4e074a6f58ae51010c73580c3b7dd043f33c',
      mime_type = 'image/png',
      width = 1024,
      height = 1024,
      has_alpha = true
  where base_creature_key = 'VERDANT_HATCHLING';
  if not found then
    raise exception 'CANONICAL_CREATURE_CATALOG_NOT_FOUND';
  end if;
end;
$$;

commit;
