-- 020: Yeni forum hiyerarşisi. Hiçbir konu/mesaj silinmez; yalnızca ad, sıra ve üst bölüm değişir.
-- Listede olmayan 5 eski bölümün konuları "Diğer" (özel yazılımlar) bölümüne taşınır, boş kalan bölüm kaldırılır.
begin;

update public.categories c set name = v.name, sort = v.sort from (values
  (1, 'Genel', 1),
  (2, 'FmkOSPrime, Xiaomi.eu ve Diğer Özel Yazılımlar', 2),
  (3, 'Xiaomi, Poco ve Redmi Orijinal Yazılımlar', 3),
  (4, 'Xiaomi, Poco, Redmi ve Diğer Markalar', 4),
  (5, 'Kernel, Kurtarma ve Kök Dosyaları', 5),
  (6, 'Android ve Bilgisayar Uygulamaları', 6),
  (7, 'Anlatımlar', 8)
) as v(id, name, sort) where c.id = v.id;
insert into public.categories (name, sort)
select v.name, v.sort from (values ('Kişiselleştirmeler', 7), ('Düzenlemeler ve Geliştirmeler', 9)) v(name, sort)
where not exists (select 1 from public.categories c where c.name = v.name);

create or replace function pg_temp.f(p_slug text, p_name text, p_descr text, p_icon text, p_cat text, p_parent text, p_sort int)
returns void language plpgsql as $$
declare cat int; par int;
begin
  if p_parent is not null then
    select id, category_id into par, cat from public.forums where slug = p_parent;
  else
    select id into cat from public.categories where name = p_cat;
  end if;
  if exists (select 1 from public.forums where slug = p_slug) then
    update public.forums set name = p_name, description = coalesce(p_descr, description),
      icon = coalesce(p_icon, icon), category_id = cat, parent_id = par, sort = p_sort
    where slug = p_slug;
  else
    insert into public.forums (category_id, parent_id, slug, name, description, icon, sort, is_rom)
    values (cat, par, p_slug, p_name, coalesce(p_descr, ''), coalesce(p_icon, '📁'), p_sort, cat = 2);
  end if;
end $$;

-- Genel
select pg_temp.f('duyurular', 'Duyurular', null, null, 'Genel', null, 1);
select pg_temp.f('haberler', 'Haberler', null, null, 'Genel', null, 2);
select pg_temp.f('rehberler', 'Anlatımlar', 'Adım adım rehberler ve kullanım anlatımları.', '📘', 'Genel', null, 3);
select pg_temp.f('yardim', 'Yardım', null, null, 'Genel', null, 4);
select pg_temp.f('tamir', 'Tamir', 'Donanım arızaları, parça değişimi ve tamir deneyimleri.', '🔧', 'Genel', null, 5);
select pg_temp.f('sohbet', 'Sohbet', null, null, 'Genel', null, 6);
select pg_temp.f('cop-kutusu', 'Çöp Kutusu', 'Kurallara uymayan veya kapatılan konular.', '🗑️', 'Genel', null, 7);
update public.forums set staff_only = true where slug = 'cop-kutusu';

-- Özel yazılımlar
select pg_temp.f('fmkos-prime', 'FmkOSPrime', null, null, 'FmkOSPrime, Xiaomi.eu ve Diğer Özel Yazılımlar', null, 1);
select pg_temp.f('diger-rom', 'Diğer', 'Xiaomi.eu, HyperTN, EliteRoms, AOSP ve diğer özel yazılımlar.', null, 'FmkOSPrime, Xiaomi.eu ve Diğer Özel Yazılımlar', null, 2);
select pg_temp.f('xiaomi-eu', 'Xiaomi.eu', null, null, null, 'diger-rom', 1);
select pg_temp.f('greeshan', 'Greeshan', 'Greeshan ROM''ları.', '🧩', null, 'diger-rom', 2);
select pg_temp.f('eliteroms', 'EliteRoms', 'EliteRoms yazılımları.', '🧩', null, 'diger-rom', 3);
select pg_temp.f('hypertn-elite', 'HyperTN', null, null, null, 'diger-rom', 4);
select pg_temp.f('miuitr-rom', 'MIUITR', 'MIUITR yazılımları.', '🧩', null, 'diger-rom', 5);
select pg_temp.f('flyme', 'Flyme', 'Flyme portları.', '🧩', null, 'diger-rom', 6);
select pg_temp.f('coloros-flyme', 'ColorOS', null, null, null, 'diger-rom', 7);
select pg_temp.f('aosp', 'AOSP', null, null, null, 'diger-rom', 8);
select pg_temp.f('diger-ozel', 'Diğer', 'Port, GSI, mod ve diğer özel yazılımlar.', '🧩', null, 'diger-rom', 9);

-- Orijinal yazılımlar
select pg_temp.f('china-rom', 'Çin', null, null, 'Xiaomi, Poco ve Redmi Orijinal Yazılımlar', null, 1);
select pg_temp.f('china-beta', 'Beta Sürümler', null, null, null, 'china-rom', 1);
select pg_temp.f('china-dev', 'Dev Sürümler', 'Çin Dev (geliştirici) sürümleri.', '🧪', null, 'china-rom', 2);
select pg_temp.f('china-stabil', 'Stabil Sürümler', null, null, null, 'china-rom', 3);
select pg_temp.f('global-rom', 'Global', null, null, 'Xiaomi, Poco ve Redmi Orijinal Yazılımlar', null, 2);

-- Markalar: Xiaomi
select pg_temp.f('xiaomi', 'Xiaomi', null, null, 'Xiaomi, Poco, Redmi ve Diğer Markalar', null, 1);
select pg_temp.f('xiaomi-5', 'Xiaomi 5 Serisi', null, '📱', null, 'xiaomi', 1);
select pg_temp.f('xiaomi-6', 'Xiaomi 6 Serisi', null, '📱', null, 'xiaomi', 2);
select pg_temp.f('xiaomi-8', 'Xiaomi 8 Serisi', null, '📱', null, 'xiaomi', 3);
select pg_temp.f('xiaomi-9', 'Xiaomi 9 Serisi', null, '📱', null, 'xiaomi', 4);
select pg_temp.f('xiaomi-10', 'Xiaomi 10 Serisi', null, '📱', null, 'xiaomi', 5);
select pg_temp.f('xiaomi-11', 'Xiaomi 11 Serisi', null, null, null, 'xiaomi', 6);
select pg_temp.f('xiaomi-12', 'Xiaomi 12 Serisi', null, null, null, 'xiaomi', 7);
select pg_temp.f('xiaomi-13', 'Xiaomi 13 Serisi', null, null, null, 'xiaomi', 8);
select pg_temp.f('xiaomi-14', 'Xiaomi 14 Serisi', null, null, null, 'xiaomi', 9);
select pg_temp.f('xiaomi-15', 'Xiaomi 15 Serisi', null, null, null, 'xiaomi', 10);
select pg_temp.f('xiaomi-17', 'Xiaomi 17 Serisi', null, '📱', null, 'xiaomi', 11);
select pg_temp.f('xiaomi-18', 'Xiaomi 18 Serisi', null, '📱', null, 'xiaomi', 12);
select pg_temp.f('xiaomi-civi-mix', 'Xiaomi Civi Serisi', null, null, null, 'xiaomi', 13);
select pg_temp.f('xiaomi-mix', 'Xiaomi Mix Serisi', null, '📱', null, 'xiaomi', 14);
select pg_temp.f('xiaomi-max', 'Xiaomi Max Serisi', null, '📱', null, 'xiaomi', 15);
select pg_temp.f('xiaomi-note', 'Xiaomi Note Serisi', null, '📱', null, 'xiaomi', 16);
select pg_temp.f('xiaomi-pad', 'Xiaomi Pad Serisi', null, null, null, 'xiaomi', 17);
select pg_temp.f('xiaomi-giyilebilir', 'Xiaomi Band Serisi', null, null, null, 'xiaomi', 18);
select pg_temp.f('xiaomi-buds', 'Xiaomi Buds', null, '🎧', null, 'xiaomi', 19);
-- Poco
select pg_temp.f('poco', 'Poco', null, null, 'Xiaomi, Poco, Redmi ve Diğer Markalar', null, 2);
select pg_temp.f('poco-c', 'Poco C Serisi', null, '📱', null, 'poco', 1);
select pg_temp.f('poco-f', 'Poco F Serisi', null, null, null, 'poco', 2);
select pg_temp.f('poco-m-c', 'Poco M Serisi', null, null, null, 'poco', 3);
select pg_temp.f('poco-x', 'Poco X Serisi', null, null, null, 'poco', 4);
select pg_temp.f('poco-pad', 'Poco Pad Serisi', null, null, null, 'poco', 5);
-- Redmi
select pg_temp.f('redmi', 'Redmi', null, null, 'Xiaomi, Poco, Redmi ve Diğer Markalar', null, 3);
select pg_temp.f('redmi-sayi', 'Redmi Serisi', null, null, null, 'redmi', 1);
select pg_temp.f('redmi-k-turbo', 'Redmi K Serisi', null, null, null, 'redmi', 2);
select pg_temp.f('redmi-note', 'Redmi Note Serisi', null, null, null, 'redmi', 3);
select pg_temp.f('redmi-s', 'Redmi S Serisi', null, '📱', null, 'redmi', 4);
select pg_temp.f('redmi-turbo', 'Redmi Turbo Serisi', null, '📱', null, 'redmi', 5);
select pg_temp.f('redmi-pad', 'Redmi Pad Serisi', null, null, null, 'redmi', 6);
select pg_temp.f('redmi-buds', 'Redmi Buds', null, '🎧', null, 'redmi', 7);
-- Diğer markalar
select pg_temp.f('diger-markalar', 'Diğer', 'Diğer telefon markaları.', null, 'Xiaomi, Poco, Redmi ve Diğer Markalar', null, 4);
select pg_temp.f('samsung', 'Samsung', null, '📱', null, 'diger-markalar', 1);
select pg_temp.f('huawei', 'Huawei', null, '📱', null, 'diger-markalar', 2);
select pg_temp.f('meizu', 'Meizu', null, '📱', null, 'diger-markalar', 3);
select pg_temp.f('oppo', 'Oppo', null, '📱', null, 'diger-markalar', 4);
select pg_temp.f('asus', 'Asus', null, '📱', null, 'diger-markalar', 5);
select pg_temp.f('leeco', 'LeEco', null, '📱', null, 'diger-markalar', 6);
select pg_temp.f('diger-marka', 'Diğer', null, '📱', null, 'diger-markalar', 7);

-- Kernel, Kurtarma, Kök
select pg_temp.f('kernel', 'Çekirdek (Kernel)', 'Moon', null, 'Kernel, Kurtarma ve Kök Dosyaları', null, 1);
select pg_temp.f('recovery', 'Kurtarma (Recovery)', 'TWRP, OrangeFox, PitchBlack, RedWolf ve SkyHawk', null, 'Kernel, Kurtarma ve Kök Dosyaları', null, 2);
select pg_temp.f('twrp', 'TWRP', null, null, null, 'recovery', 1);
select pg_temp.f('orangefox', 'OrangeFox', null, null, null, 'recovery', 2);
select pg_temp.f('pitchblack', 'PitchBlack', null, '🛟', null, 'recovery', 3);
select pg_temp.f('redwolf', 'RedWolf', null, '🛟', null, 'recovery', 4);
select pg_temp.f('skyhawk', 'SkyHawk', null, '🛟', null, 'recovery', 5);
select pg_temp.f('diger-recovery', 'Diğer Recovery''ler', null, null, null, 'recovery', 6);
select pg_temp.f('root', 'Kök (Root)', null, null, 'Kernel, Kurtarma ve Kök Dosyaları', null, 3);
select pg_temp.f('magisk-modul', 'Modüller', null, null, null, 'root', 1);
select pg_temp.f('xposed', 'Xposed Installer', null, null, null, 'root', 2);

-- Uygulamalar
select pg_temp.f('uygulamalar', 'Uygulamalar', null, null, 'Android ve Bilgisayar Uygulamaları', null, 1);
select pg_temp.f('android-uygulama', 'Android', null, null, null, 'uygulamalar', 1);
select pg_temp.f('xiaomi-uygulama', 'Xiaomi', null, null, null, 'uygulamalar', 2);
select pg_temp.f('pc-araclari', 'Bilgisayar', null, null, null, 'uygulamalar', 3);
select pg_temp.f('gcam', 'Google Kamera', null, null, null, 'uygulamalar', 4);

-- Kişiselleştirmeler (üst bölüm önce taşınır; alt bölümler kategorisini ondan alır)
select pg_temp.f('temalar', 'Duvar Kağıtları ve Temalar', null, null, 'Kişiselleştirmeler', null, 1);
select pg_temp.f('animasyon', 'Açılış Animasyonları', null, null, null, 'temalar', 1);
select pg_temp.f('kisisel-araclar', 'Araçlar', 'Kişiselleştirme araçları.', '🧰', null, 'temalar', 2);
select pg_temp.f('duvar-kagidi', 'Duvar Kağıtları', null, null, null, 'temalar', 3);
select pg_temp.f('kilit-ekrani', 'Kilit Ekranı', null, '🔒', null, 'temalar', 4);
select pg_temp.f('font-ikon', 'Simgeler', null, null, null, 'temalar', 5);
select pg_temp.f('yazi-tipleri', 'Yazı Tipleri', null, '🔤', null, 'temalar', 6);
select pg_temp.f('tema', 'Temalar', null, null, null, 'temalar', 7);

-- Anlatımlar
select pg_temp.f('duzenleme-programlari', 'Düzenleme Programları', 'ROM ve dosya düzenleme programları.', '🛠️', 'Anlatımlar', null, 1);
select pg_temp.f('operatorler', 'Operatörler', null, null, 'Anlatımlar', null, 2);
select pg_temp.f('turkcell', 'Turkcell', null, null, null, 'operatorler', 1);
select pg_temp.f('turk-telekom', 'Türk Telekom', null, null, null, 'operatorler', 2);
select pg_temp.f('vodafone', 'Vodafone', null, null, null, 'operatorler', 3);
select pg_temp.f('netgsm', 'Netgsm', null, '📶', null, 'operatorler', 4);

-- Düzenlemeler ve Geliştirmeler
select pg_temp.f('gelistirme-anlatimlar', 'Anlatımlar', 'Düzenleme ve geliştirme anlatımları.', '📘', 'Düzenlemeler ve Geliştirmeler', null, 1);
select pg_temp.f('duzenleme-talimatlari', 'Düzenleme Talimatları', null, '📝', null, 'gelistirme-anlatimlar', 1);
select pg_temp.f('diller', 'Diller', 'Dil paketleri ve çeviriler.', '🌐', 'Düzenlemeler ve Geliştirmeler', null, 2);
select pg_temp.f('modlar', 'Modlar', 'Sistem modları.', '🧬', 'Düzenlemeler ve Geliştirmeler', null, 3);
select pg_temp.f('programlar', 'Programlar', 'Geliştirme programları.', '💻', 'Düzenlemeler ve Geliştirmeler', null, 4);

-- Listede olmayan eski bölümlerin konuları "Diğer"e taşınır (veri korunur)
select set_config('app.sys', '1', true);
update public.topics set forum_id = (select id from public.forums where slug = 'diger-ozel')
where forum_id in (select id from public.forums where slug in ('hyperos-4', 'hyperos-3', 'hyperos-mod', 'hyperos-port', 'gsi'));
delete from public.forums f where f.slug in ('hyperos-4', 'hyperos-3', 'hyperos-mod', 'hyperos-port', 'gsi')
  and not exists (select 1 from public.topics t where t.forum_id = f.id);

update public.forums f set
  topic_count = (select count(*) from public.topics t where t.forum_id = f.id),
  post_count = (select count(*) from public.posts p join public.topics t on t.id = p.topic_id where t.forum_id = f.id),
  last_topic_id = (select t.id from public.topics t where t.forum_id = f.id order by t.last_post_at desc limit 1);
select set_config('app.sys', '0', true);

commit;

select (select count(*) from public.forums) as bolum, (select count(*) from public.topics) as konu;
