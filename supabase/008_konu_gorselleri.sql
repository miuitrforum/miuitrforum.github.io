-- Konu/cevap görselleri: herkese açık okuma, üyeler yalnızca kendi klasörüne yükler.
-- Görseller tarayıcıda küçültülüp sıkıştırılır (≈ 100-450 KB); sunucu tarafı sınır 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', true, 2097152, array['image/webp','image/jpeg','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "postimg_read" on storage.objects;
create policy "postimg_read" on storage.objects for select using (bucket_id = 'post-images');
drop policy if exists "postimg_ins" on storage.objects;
create policy "postimg_ins" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "postimg_del" on storage.objects;
create policy "postimg_del" on storage.objects for delete to authenticated
  using (bucket_id = 'post-images' and ((storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','mod'))));
