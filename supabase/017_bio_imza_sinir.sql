-- 017: BBCode ile yazılan "Hakkınızda" ve imzalar uzun olabilir; sınırlar genişletildi
alter table public.profiles drop constraint if exists profiles_bio_check;
alter table public.profiles add constraint profiles_bio_check check (bio is null or char_length(bio) <= 3000);
alter table public.profiles drop constraint if exists profiles_signature_check;
alter table public.profiles add constraint profiles_signature_check check (signature is null or char_length(signature) <= 1000);
select 'tamam' as sonuc;
