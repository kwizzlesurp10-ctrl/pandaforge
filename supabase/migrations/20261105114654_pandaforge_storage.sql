-- 🐼 PandaForge Storage: private `artifacts` bucket. Object paths are `<owner_uuid>/<session_uuid>/<kind>/<file>`,
-- so the first folder segment is the owner. The bridge uploads with the service-role key; users read via signed URLs.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'artifacts',
  'artifacts',
  false,
  524288000, -- 500 MiB per object (also bounded by the project's global upload limit)
  array['image/png', 'image/jpeg', 'video/mp4', 'video/webm', 'application/json', 'text/markdown', 'text/plain']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Owner policies (select + insert + update + delete; upsert needs all three of insert/select/update).
create policy "artifacts bucket: owner can read"
  on storage.objects for select to authenticated
  using (bucket_id = 'artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "artifacts bucket: owner can upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "artifacts bucket: owner can update"
  on storage.objects for update to authenticated
  using (bucket_id = 'artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "artifacts bucket: owner can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);
