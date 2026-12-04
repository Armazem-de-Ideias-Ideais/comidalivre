-- Comida Livre: photo storage. The browser re-encodes every image to WebP (which drops
-- EXIF and GPS metadata) before upload; the bucket only accepts WebP up to 10 MB, and
-- each person can write only inside photos/<their user id>/.
-- Skipped automatically on plain PostgreSQL (local tests), where the storage schema does not exist.
do $$
begin
  if not exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    raise notice 'storage schema not found; skipping photo bucket setup';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', true, 10485760, array['image/webp'])
  on conflict (id) do update set public = true, file_size_limit = 10485760, allowed_mime_types = array['image/webp'];

  execute $p$
    create policy "photos: owner uploads into own folder" on storage.objects
      for insert to authenticated
      with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  $p$;
  execute $p$
    create policy "photos: owner deletes own files" on storage.objects
      for delete to authenticated
      using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  $p$;
end $$;
