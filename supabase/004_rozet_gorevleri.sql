-- 004: Referans forumla birebir rozet kataloğu (görselli) + görevler + kişisel detay alanları
-- Tekrar çalıştırılabilir.

-- ---------- Profil: kişisel detaylar ve sosyal kimlikler ----------
alter table public.profiles add column if not exists team text check (team is null or team in ('galatasaray','fenerbahce','besiktas','trabzonspor','diger'));
alter table public.profiles add column if not exists show_birthday boolean not null default true;
alter table public.profiles add column if not exists show_birth_year boolean not null default true;
alter table public.profiles add column if not exists social jsonb not null default '{}'::jsonb;
alter table public.profiles drop constraint if exists profiles_social_size;
alter table public.profiles add constraint profiles_social_size check (length(social::text) <= 600);

-- ---------- Rozet: görsel ve görev metni ----------
alter table public.badges add column if not exists image text;
alter table public.badges add column if not exists task text;

-- Listede olmayan simge rozetleri kaldır (şeritler kalır)
delete from public.badges where id in ('fenerbahce','besiktas','trabzonspor','ilk-mesaj','mesaj-500','mesaj-1000','konu-10','begeni-1000','kidem-1','kidem-5');

-- Kural türleri:
--   posts/topics/likes/followers/following/days >= N   sayaç
--   role=admin                                          yetki
--   team=galatasaray                                    tercihlerde takım seçimi
--   social=telegram                                     sosyal kimliğini ekleyen
--   forum:temalar>=5                                    o bölümde (alt forumlar dahil) N konu
--   date:10-29  /  date:2026-03-20                       o gün siteye giriş yapan
insert into public.badges (id, name, icon, color, style, auto_rule, description, task, image, sort) values
 ('miuitr-ailesi','MIUITRForum Ailesi','💛','#ff6900','icon','days>=30','MIUITRForum ailesinin bir parçası','30 gün boyunca üye kal','img/badges/miuitr-ailesi.svg',10),
 ('miuitr-tester','MIUITR Tester','🧪','#10b981','icon',null,'ROM ve güncellemeleri test eden üye','Bir beta ROM için test raporu paylaş, yönetici onaylasın','img/badges/miuitr-tester.png',11),
 ('yonetici','Yönetici','🛡️','#eab308','icon','role=admin','Forum yöneticisi','Forum yönetim ekibine katıl','img/badges/yonetici.png',12),
 ('vip','VIP Üye','👑','#eab308','icon',null,'Ayrıcalıklı üye','Foruma katkılarınla yönetimin VIP seçimine gir','img/badges/vip.png',13),
 ('galatasaray','Galatasaray','🦁','#dc2626','icon','team=galatasaray','Cimbom taraftarı','Tercihler sayfasında takımını Galatasaray seç','img/badges/galatasaray.png',14),
 ('ramazan','Ramazan Bayramı','🌙','#0ea5e9','icon','date:2026-03-20,2026-03-21,2026-03-22,2027-03-09,2027-03-10,2027-03-11,2028-02-26,2028-02-27,2028-02-28','Ramazan Bayramı kutlaması','Ramazan Bayramı günlerinde foruma giriş yap','img/badges/ramazan.png',15),
 ('kurban','Kurban Bayramı','🐑','#16a34a','icon','date:2026-05-27,2026-05-28,2026-05-29,2026-05-30,2027-05-16,2027-05-17,2027-05-18,2027-05-19,2028-05-05,2028-05-06,2028-05-07,2028-05-08','Kurban Bayramı kutlaması','Kurban Bayramı günlerinde foruma giriş yap','img/badges/kurban.png',16),
 ('kadir','Kadir Gecesi','✨','#6366f1','icon','date:2026-03-16,2026-03-17,2027-03-05,2027-03-06,2028-02-22,2028-02-23','Kadir Gecesi','Kadir Gecesi foruma giriş yap','img/badges/kadir.png',17),
 ('yilbasi','Mutlu Yıllar','🎄','#ef4444','icon','date:12-31,01-01','Yeni yıl kutlaması','31 Aralık veya 1 Ocak''ta foruma giriş yap','img/badges/yilbasi.png',18),
 ('10-kasim','Mustafa Kemal Atatürk''ü Anma Günü','🕊️','#1f2937','icon','date:11-10','10 Kasım Atatürk''ü Anma Günü','10 Kasım''da foruma giriş yap','img/badges/10-kasim.png',19),
 ('30-agustos','30 Ağustos Zafer Bayramı','🎖️','#b91c1c','icon','date:08-30','30 Ağustos Zafer Bayramı','30 Ağustos''ta foruma giriş yap','img/badges/30-agustos.png',20),
 ('23-nisan','23 Nisan Ulusal Egemenlik ve Çocuk Bayramı','🎈','#e11d48','icon','date:04-23','23 Nisan Ulusal Egemenlik ve Çocuk Bayramı','23 Nisan''da foruma giriş yap','img/badges/23-nisan.png',21),
 ('24-kasim','24 Kasım Öğretmenler Günü','📚','#2563eb','icon','date:11-24','24 Kasım Öğretmenler Günü','24 Kasım''da foruma giriş yap','img/badges/24-kasim.png',22),
 ('29-ekim','29 Ekim Cumhuriyet Bayramı','🇹🇷','#dc2626','icon','date:10-29','29 Ekim Cumhuriyet Bayramı','29 Ekim''de foruma giriş yap','img/badges/29-ekim.png',23),
 ('19-mayis','19 Mayıs Atatürk''ü Anma Gençlik ve Spor Bayramı','🏃','#ea580c','icon','date:05-19','19 Mayıs Atatürk''ü Anma, Gençlik ve Spor Bayramı','19 Mayıs''ta foruma giriş yap','img/badges/19-mayis.png',24),
 ('fidan','Fidan Bağışı','🌳','#22c55e','icon',null,'Fidan bağışı yapan üye','TEMA veya OGM''ye fidan bağışla, belgeni yöneticiye gönder','img/badges/fidan.png',25),
 ('telegram','Telegram Takipçisi','✈️','#229ed9','icon','social=telegram','Telegram kanalımızın takipçisi','Kanalımıza katıl ve Kişisel detaylar > Sosyal kimlikler''e Telegram adını yaz','img/badges/telegram.png',26),
 ('facebook','Facebook Takipçisi','📘','#1877f2','icon','social=facebook','Facebook sayfamızın takipçisi','Sayfamızı takip et ve Sosyal kimlikler''e Facebook adını yaz','img/badges/facebook.png',27),
 ('twitter','Twitter Takipçisi','🐦','#1d9bf0','icon','social=twitter','Twitter hesabımızın takipçisi','Hesabımızı takip et ve Sosyal kimlikler''e Twitter adını yaz','img/badges/twitter.png',28),
 ('instagram','İnstagram Takipçisi','📸','#e1306c','icon','social=instagram','İnstagram hesabımızın takipçisi','Hesabımızı takip et ve Sosyal kimlikler''e İnstagram adını yaz','img/badges/instagram.png',29),
 ('youtube','Youtube Takipçisi','▶️','#ff0000','icon','social=youtube','Youtube kanalımızın abonesi','Kanalımıza abone ol ve Sosyal kimlikler''e Youtube adını yaz','img/badges/youtube.png',30),
 ('google','Google Takipçisi','🔎','#4285f4','icon','social=google','Google Haberler''de takipçimiz','Google Haberler''de bizi takip et ve Sosyal kimlikler''e Google adını yaz','img/badges/google.png',31),
 ('destekci','Destekçi','🤝','#14b8a6','icon',null,'Foruma destek veren üye','Foruma bağış veya emekle destek ol','img/badges/destekci.png',32),
 ('sponsor','Sponsor','💎','#06b6d4','icon',null,'Forum sponsoru','Forumun sponsoru ol','img/badges/sponsor.png',33),
 ('tema-ustasi','Temaların Efendisi','🎨','#8b5cf6','icon','forum:temalar>=5','Tema ve kişiselleştirme ustası','Temalar & Duvar Kağıtları bölümünde 5 konu aç','img/badges/tema-ustasi.gif',34),
 ('takipci-100','100 Ve Üzeri Takipçi Sayısı','🌟','#f97316','icon','followers>=100','100 veya daha fazla takipçi','100 takipçiye ulaş','img/badges/takipci-100.png',35),
 ('takipci','Takipçi','👣','#a855f7','icon','followers>=1','Takip edilen üye','İlk takipçini kazan','img/badges/takipci.png',36),
 ('mesaj-100','100 Mesaj','💯','#f59e0b','icon','posts>=100','100 mesaja ulaştı','100 mesaj yaz','img/badges/mesaj-100.png',37),
 ('konu-100','100 Konu','🗂️','#0284c7','icon','topics>=100','100 konu açtı','100 konu aç','img/badges/konu-100.png',38),
 ('begeni-100','100 Beğeni','👍','#16a34a','icon','likes>=100','100 beğeni aldı','Mesajlarınla 100 beğeni topla','img/badges/begeni-100.png',39)
on conflict (id) do update set name = excluded.name, icon = excluded.icon, color = excluded.color, style = excluded.style,
  auto_rule = excluded.auto_rule, description = excluded.description, task = excluded.task, image = excluded.image, sort = excluded.sort;

-- ---------- Görevleri kontrol eden rozet dağıtıcı ----------
create or replace function public.award_auto_badges(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  p profiles%rowtype; b record; k text; v text; ok boolean; n int; today date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if auth.uid() is not null and uid <> auth.uid() and not is_admin() and pg_trigger_depth() = 0 then return; end if;
  select * into p from profiles where id = uid;
  if not found then return; end if;
  for b in select id, auto_rule from badges where auto_rule is not null
           and id not in (select badge_id from user_badges where user_id = uid) loop
    ok := false;
    if b.auto_rule like 'date:%' then
      ok := to_char(today, 'MM-DD') = any(string_to_array(substr(b.auto_rule, 6), ','))
         or to_char(today, 'YYYY-MM-DD') = any(string_to_array(substr(b.auto_rule, 6), ','));
    elsif b.auto_rule like 'role=%' then ok := p.role = split_part(b.auto_rule, '=', 2);
    elsif b.auto_rule like 'team=%' then ok := coalesce(p.team = split_part(b.auto_rule, '=', 2), false);
    elsif b.auto_rule like 'social=%' then ok := coalesce(length(trim(p.social ->> split_part(b.auto_rule, '=', 2))), 0) > 1;
    elsif b.auto_rule like 'forum:%' then
      k := split_part(substr(b.auto_rule, 7), '>=', 1);
      select count(*) into n from topics t join forums f on f.id = t.forum_id
        left join forums pf on pf.id = f.parent_id
        where t.author_id = uid and (f.slug = k or pf.slug = k);
      ok := n >= split_part(b.auto_rule, '>=', 2)::int;
    else
      k := split_part(b.auto_rule, '>=', 1); v := split_part(b.auto_rule, '>=', 2);
      n := case k when 'posts' then p.post_count when 'topics' then p.topic_count when 'likes' then p.like_count
                  when 'followers' then p.follower_count when 'following' then p.following_count
                  when 'days' then extract(day from now() - p.created_at)::int else -1 end;
      ok := v ~ '^\d+$' and n >= v::int;
    end if;
    if ok then insert into user_badges (user_id, badge_id) values (uid, b.id) on conflict do nothing; end if;
  end loop;
end $$;
grant execute on function public.award_auto_badges(uuid) to authenticated;

-- Doğum tarihi bir kez girilince yalnızca yönetici değiştirebilir
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if pg_trigger_depth() > 1 or current_setting('app.sys', true) = '1' then return new; end if;
  new.post_count := old.post_count; new.like_count := old.like_count; new.created_at := old.created_at;
  new.topic_count := old.topic_count; new.follower_count := old.follower_count; new.following_count := old.following_count;
  if not public.is_admin() then
    new.role := old.role; new.verified := old.verified; new.username := old.username;
    if old.birth_date is not null then new.birth_date := old.birth_date; end if;
  end if;
  return new;
end $$;

-- Mevcut üyelere görevleri hemen uygula
do $$ declare r record; begin
  for r in select id from public.profiles loop perform public.award_auto_badges(r.id); end loop;
end $$;

select count(*) as rozet from public.badges;
