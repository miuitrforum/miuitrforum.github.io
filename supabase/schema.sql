eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpocWlodnppeGRrdm5ocGNmZ3RiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMzM2NTUsImV4cCI6MjExMTkwOTY1NX0.S3PLlU4h_5QHlBbpe-CmzyqdEnx3ul35QnpCnW5NSLE
-- ============ PROFIL RESIMLERI (Storage) ============
-- Herkese açık 'avatars' kovası; her üye yalnızca kendi klasörüne (kendi id'si) en fazla 200 KB resim yükleyebilir.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 204800, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = true, file_size_limit = 204800, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatar_read" on storage.objects;
create policy "avatar_read" on storage.objects for select using (bucket_id = 'avatars');
drop policy if exists "avatar_ins" on storage.objects;
create policy "avatar_ins" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar_upd" on storage.objects;
create policy "avatar_upd" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar_del" on storage.objects;
create policy "avatar_del" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
