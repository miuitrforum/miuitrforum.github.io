-- 021: APK Dosyaları bölümü (Android ve Bilgisayar Uygulamaları altında)
insert into public.forums (category_id, slug, name, description, icon, sort, is_rom)
select 6, 'apk-dosyalari', 'APK Dosyaları', 'Üyelerin paylaştığı APK dosyaları. Kaynağından emin olmadığınız dosyaları yüklemeyin.', '📲', 2, false
where not exists (select 1 from public.forums where slug = 'apk-dosyalari');
select id, name from public.forums where slug = 'apk-dosyalari';
