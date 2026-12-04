-- 003: Alt forumlar (referans forumdaki cihaz serileri, ROM türleri, recovery, operatörler)
-- Tekrar çalıştırılabilir: var olan slug'lar atlanır.

alter table public.forums add column if not exists parent_id int references public.forums(id) on delete cascade;
create index if not exists forums_parent_idx on public.forums(parent_id);

insert into public.categories (name, sort)
select 'Operatörler', 7 where not exists (select 1 from public.categories where name = 'Operatörler');

insert into public.forums (category_id, slug, name, description, icon, sort, is_rom)
select c.id, 'operatorler', 'Operatör Ayarları', 'VoLTE, VoWiFi, APN ve operatör sorunları', '📶', 1, false
from public.categories c where c.name = 'Operatörler'
and not exists (select 1 from public.forums where slug = 'operatorler');

with sub(parent, slug, name, description, icon, sort, is_rom) as (values
  ('xiaomi', 'xiaomi-15', 'Xiaomi 15 Serisi', '15, 15 Pro, 15 Ultra', '📱', 1, false),
  ('xiaomi', 'xiaomi-14', 'Xiaomi 14 Serisi', '14, 14 Pro, 14 Ultra, 14T', '📱', 2, false),
  ('xiaomi', 'xiaomi-13', 'Xiaomi 13 Serisi', '13, 13 Pro, 13 Ultra, 13T', '📱', 3, false),
  ('xiaomi', 'xiaomi-12', 'Xiaomi 12 Serisi', '12, 12 Pro, 12T, 12 Lite', '📱', 4, false),
  ('xiaomi', 'xiaomi-11', 'Xiaomi 11 ve öncesi', 'Mi 11, Mi 10, Mi 9 ve eski modeller', '📱', 5, false),
  ('xiaomi', 'xiaomi-civi-mix', 'Civi & Mix', 'Xiaomi Civi, Mix Fold, Mix Flip', '📱', 6, false),
  ('xiaomi', 'xiaomi-pad', 'Xiaomi Pad', 'Xiaomi tabletleri', '📟', 7, false),
  ('xiaomi', 'xiaomi-giyilebilir', 'Band, Watch & Buds', 'Akıllı bileklik, saat ve kulaklıklar', '⌚', 8, false),
  ('redmi', 'redmi-note', 'Redmi Note Serisi', 'Redmi Note 10 – 14 ve tüm Pro/Pro+ modeller', '📱', 1, false),
  ('redmi', 'redmi-k-turbo', 'Redmi K & Turbo', 'Redmi K serisi ve Turbo modeller', '📱', 2, false),
  ('redmi', 'redmi-sayi', 'Redmi Rakamlı Seri', 'Redmi 10 – 14, A ve C serisi', '📱', 3, false),
  ('redmi', 'redmi-pad', 'Redmi Pad', 'Redmi tabletleri', '📟', 4, false),
  ('poco', 'poco-f', 'Poco F Serisi', 'Poco F3 – F7', '📱', 1, false),
  ('poco', 'poco-x', 'Poco X Serisi', 'Poco X3 – X7', '📱', 2, false),
  ('poco', 'poco-m-c', 'Poco M & C Serisi', 'Poco M ve C modelleri', '📱', 3, false),
  ('poco', 'poco-pad', 'Poco Pad', 'Poco tabletleri', '📟', 4, false),
  ('hyperos-mod', 'hyperos-port', 'Port ROM''lar', 'Başka cihazdan port edilen HyperOS ROM''ları', '🔁', 1, true),
  ('hyperos-mod', 'hypertn-elite', 'HyperTN & EliteRoms', 'Popüler mod ROM ekipleri', '🏆', 2, true),
  ('aosp', 'coloros-flyme', 'ColorOS, Flyme & OneUI Port', 'Diğer marka arayüz portları', '🎭', 1, true),
  ('aosp', 'gsi', 'GSI ROM''lar', 'Project Treble genel sistem kalıpları', '🧱', 2, true),
  ('china-rom', 'china-stabil', 'Çin Stabil', 'Resmi Çin kararlı sürümler', '✅', 1, true),
  ('china-rom', 'china-beta', 'Çin Beta / Dev', 'Haftalık ve kapalı beta sürümler', '🧪', 2, true),
  ('global-rom', 'global-fastboot', 'Fastboot ROM''lar', 'Bilgisayarla yüklenen tam paketler', '💻', 1, true),
  ('global-rom', 'global-recovery', 'Recovery / OTA ROM''lar', 'Telefondan güncellenen paketler', '📲', 2, true),
  ('recovery', 'twrp', 'TWRP', 'Team Win Recovery Project', '🧰', 1, true),
  ('recovery', 'orangefox', 'OrangeFox', 'OrangeFox Recovery', '🦊', 2, true),
  ('recovery', 'diger-recovery', 'Diğer Recovery''ler', 'PitchBlack, SHRP, RedWolf…', '🛠️', 3, true),
  ('root', 'magisk-modul', 'Magisk & KernelSU Modülleri', 'Modül paylaşımları', '🧩', 1, false),
  ('root', 'xposed', 'LSPosed / Xposed', 'Xposed modülleri', '🪝', 2, false),
  ('uygulamalar', 'android-uygulama', 'Android Uygulamaları', 'APK ve uygulama paylaşımları', '🤖', 1, false),
  ('uygulamalar', 'xiaomi-uygulama', 'Xiaomi Sistem Uygulamaları', 'Güncel MIUI / HyperOS sistem uygulamaları', '🧡', 2, false),
  ('uygulamalar', 'gcam', 'Google Kamera (GCam)', 'Cihazına uygun GCam ve config dosyaları', '📷', 3, false),
  ('uygulamalar', 'pc-araclari', 'PC Araçları', 'Mi Flash, ADB, sürücüler, unlock araçları', '🖥️', 4, false),
  ('temalar', 'tema', 'Temalar', 'Tema mağazası temaları (mtz)', '🎨', 1, false),
  ('temalar', 'duvar-kagidi', 'Duvar Kağıtları', 'Statik ve canlı duvar kağıtları', '🖼️', 2, false),
  ('temalar', 'font-ikon', 'Font & İkon Paketleri', 'Yazı tipleri ve ikon paketleri', '🔤', 3, false),
  ('temalar', 'animasyon', 'Açılış & Şarj Animasyonları', 'Boot ve şarj animasyonları', '✨', 4, false),
  ('operatorler', 'turkcell', 'Turkcell', 'Turkcell VoLTE / VoWiFi / APN', '🟡', 1, false),
  ('operatorler', 'vodafone', 'Vodafone', 'Vodafone VoLTE / VoWiFi / APN', '🔴', 2, false),
  ('operatorler', 'turk-telekom', 'Türk Telekom', 'Türk Telekom VoLTE / VoWiFi / APN', '🔵', 3, false)
)
insert into public.forums (category_id, parent_id, slug, name, description, icon, sort, is_rom)
select p.category_id, p.id, s.slug, s.name, s.description, s.icon, s.sort, s.is_rom
from sub s join public.forums p on p.slug = s.parent
where not exists (select 1 from public.forums f where f.slug = s.slug);

select count(*) as alt_forum from public.forums where parent_id is not null;
