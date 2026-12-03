-- MIUITR Forum — 002: zengin profil, rozet sistemi, takip
-- schema.sql'den SONRA çalıştırılır. Tekrar çalıştırmak güvenlidir.

-- ============ PROFİL ALANLARI ============
alter table public.profiles
  add column if not exists title text check (char_length(title) <= 60),
  add column if not exists verified boolean not null default false,
  add column if not exists location text check (char_length(location) <= 40),
  add column if not exists website text check (char_length(website) <= 120),
  add column if not exists birth_date date,
  add column if not exists devices text[] not null default '{}' check (cardinality(devices) <= 8),
  add column if not exists topic_count int not null default 0,
  add column if not exists follower_count int not null default 0,
  add column if not exists following_count int not null default 0;

update public.profiles p set topic_count = (select count(*) from public.topics t where t.author_id = p.id);

-- ============ ROZETLER ============
create table if not exists public.badges (
  id text primary key,
  name text not null,
  icon text not null,
  color text not null default '#ff6900',
  style text not null default 'icon' check (style in ('icon','bar')),
  auto_rule text,                      -- ör. 'posts>=100', 'likes>=100', 'days>=365'
  description text,
  sort int not null default 100
);

create table if not exists public.user_badges (
  user_id uuid references public.profiles(id) on delete cascade,
  badge_id text references public.badges(id) on delete cascade,
  granted_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create table if not exists public.follows (
  follower_id uuid references public.profiles(id) on delete cascade,
  following_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- Otomatik rozet dağıtımı
create or replace function public.award_auto_badges(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and uid <> auth.uid() and not is_admin() and pg_trigger_depth() = 0 then return; end if;
  insert into user_badges (user_id, badge_id)
  select p.id, b.id from badges b join profiles p on p.id = uid
  where b.auto_rule is not null
    and (case split_part(b.auto_rule, '>=', 1)
          when 'posts' then p.post_count
          when 'topics' then p.topic_count
          when 'likes' then p.like_count
          when 'followers' then p.follower_count
          when 'following' then p.following_count
          when 'days' then extract(day from now() - p.created_at)::int
          else -1 end) >= split_part(b.auto_rule, '>=', 2)::int
  on conflict do nothing;
end $$;

-- Üye korumaları: sayaçlar, rol, onay rozeti ve kullanıcı adı yalnızca yöneticide
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if pg_trigger_depth() > 1 or current_setting('app.sys', true) = '1' then return new; end if;
  new.post_count := old.post_count; new.like_count := old.like_count; new.created_at := old.created_at;
  new.topic_count := old.topic_count; new.follower_count := old.follower_count; new.following_count := old.following_count;
  if not public.is_admin() then
    new.role := old.role; new.verified := old.verified; new.username := old.username;
  end if;
  return new;
end $$;

-- Konu, mesaj, beğeni tetikleyicilerine rozet + konu sayacı
create or replace function public.on_topic_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update forums set topic_count = topic_count + 1, last_topic_id = new.id where id = new.forum_id;
  update profiles set topic_count = topic_count + 1 where id = new.author_id;
  perform award_auto_badges(new.author_id);
  return new;
end $$;

create or replace function public.on_post_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare t record; is_first boolean;
begin
  select * into t from topics where id = new.topic_id;
  is_first := not exists (select 1 from posts where topic_id = new.topic_id and id <> new.id);
  if t.locked and not is_first and not is_mod() then raise exception 'Konu kilitli'; end if;
  if not is_first then
    update topics set reply_count = reply_count + 1, last_post_at = now(), last_poster_id = new.author_id
      where id = new.topic_id;
    if t.author_id <> new.author_id then
      insert into notifications (user_id, actor_id, topic_id, kind) values (t.author_id, new.author_id, t.id, 'reply');
    end if;
  end if;
  update forums set post_count = post_count + 1, last_topic_id = new.topic_id where id = t.forum_id;
  update profiles set post_count = post_count + 1 where id = new.author_id;
  perform award_auto_badges(new.author_id);
  return new;
end $$;

create or replace function public.on_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record; d int; r record;
begin
  if tg_op = 'INSERT' then d := 1; r := new; else d := -1; r := old; end if;
  select * into p from posts where id = r.post_id;
  if p is null then return null; end if;
  update posts set like_count = like_count + d where id = p.id;
  update profiles set like_count = like_count + d where id = p.author_id;
  update topics set like_count = like_count + d where id = p.topic_id;
  if d = 1 and p.author_id <> r.user_id then
    insert into notifications (user_id, actor_id, topic_id, kind) values (p.author_id, r.user_id, p.topic_id, 'like');
    perform award_auto_badges(p.author_id);
  end if;
  return null;
end $$;

-- Takip sayaçları
create or replace function public.on_follow() returns trigger
language plpgsql security definer set search_path = public as $$
declare d int; r record;
begin
  if tg_op = 'INSERT' then d := 1; r := new; else d := -1; r := old; end if;
  update profiles set following_count = following_count + d where id = r.follower_id;
  update profiles set follower_count = follower_count + d where id = r.following_id;
  if d = 1 then
    perform award_auto_badges(r.follower_id);
    perform award_auto_badges(r.following_id);
    insert into notifications (user_id, actor_id, kind) values (r.following_id, r.follower_id, 'follow');
  end if;
  return null;
end $$;
drop trigger if exists follow_chg on public.follows;
create trigger follow_chg after insert or delete on public.follows for each row execute function public.on_follow();

-- ============ GÜVENLİK ============
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.follows enable row level security;

drop policy if exists "read_all" on public.badges;
create policy "read_all" on public.badges for select using (true);
drop policy if exists "admin_all" on public.badges;
create policy "admin_all" on public.badges for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read_all" on public.user_badges;
create policy "read_all" on public.user_badges for select using (true);
drop policy if exists "admin_all" on public.user_badges;
create policy "admin_all" on public.user_badges for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read_all" on public.follows;
create policy "read_all" on public.follows for select using (true);
drop policy if exists "own_ins" on public.follows;
create policy "own_ins" on public.follows for insert with check (follower_id = auth.uid());
drop policy if exists "own_del" on public.follows;
create policy "own_del" on public.follows for delete using (follower_id = auth.uid());

grant select on public.badges, public.user_badges, public.follows to anon, authenticated;
grant insert, update, delete on public.badges, public.user_badges, public.follows to authenticated;
grant execute on function public.award_auto_badges(uuid) to authenticated;

-- ============ ROZET KATALOĞU ============
insert into public.badges (id, name, icon, color, style, auto_rule, description, sort) values
 ('site-kurucusu','Site Kurucusu','🏛️','#64748b','bar',null,'MIUITR Forum''un kurucusu',1),
 ('rom-gelistirici','Rom Geliştiricisi','📱','#475569','bar',null,'Forumda ROM geliştiren üye',2),
 ('tema-ustasi','Temaların Efendisi','🎨','#8b5cf6','bar',null,'Tema ve kişiselleştirme ustası',3),
 ('miuitr-ailesi','MIUITR Ailesi','💛','#f59e0b','icon',null,'MIUITR ekibinin bir parçası',10),
 ('miuitr-tester','MIUITR Tester','🧪','#10b981','icon',null,'ROM ve güncellemeleri test eden üye',11),
 ('vip','VIP Üye','👑','#eab308','icon',null,'Ayrıcalıklı üye',12),
 ('destekci','Destekçi','🤝','#14b8a6','icon',null,'Foruma destek veren üye',13),
 ('sponsor','Sponsor','💎','#06b6d4','icon',null,'Forum sponsoru',14),
 ('fidan','Fidan Bağışı','🌳','#22c55e','icon',null,'Fidan bağışı yapan üye',15),
 ('galatasaray','Galatasaray','🦁','#dc2626','icon',null,'Cimbom taraftarı',20),
 ('fenerbahce','Fenerbahçe','🐤','#1e3a8a','icon',null,'Fenerbahçe taraftarı',21),
 ('besiktas','Beşiktaş','🦅','#111827','icon',null,'Beşiktaş taraftarı',22),
 ('trabzonspor','Trabzonspor','🌊','#7f1d1d','icon',null,'Trabzonspor taraftarı',23),
 ('ramazan','Ramazan Bayramı','🌙','#0ea5e9','icon',null,'Ramazan Bayramı kutlaması',30),
 ('kurban','Kurban Bayramı','🐑','#16a34a','icon',null,'Kurban Bayramı kutlaması',31),
 ('kadir','Kadir Gecesi','✨','#6366f1','icon',null,'Kadir Gecesi',32),
 ('yilbasi','Mutlu Yıllar','🎄','#ef4444','icon',null,'Yılbaşı kutlaması',33),
 ('10-kasim','Atatürk''ü Anma Günü','🕊️','#1f2937','icon',null,'10 Kasım Atatürk''ü Anma Günü',34),
 ('30-agustos','30 Ağustos Zafer Bayramı','🎖️','#b91c1c','icon',null,'30 Ağustos Zafer Bayramı',35),
 ('23-nisan','23 Nisan','🎈','#e11d48','icon',null,'Ulusal Egemenlik ve Çocuk Bayramı',36),
 ('24-kasim','Öğretmenler Günü','📚','#2563eb','icon',null,'24 Kasım Öğretmenler Günü',37),
 ('29-ekim','29 Ekim Cumhuriyet Bayramı','🇹🇷','#dc2626','icon',null,'Cumhuriyet Bayramı',38),
 ('19-mayis','19 Mayıs','🏃','#ea580c','icon',null,'Atatürk''ü Anma, Gençlik ve Spor Bayramı',39),
 ('telegram','Telegram Takipçisi','✈️','#229ed9','icon',null,'Telegram kanalımızın takipçisi',50),
 ('facebook','Facebook Takipçisi','📘','#1877f2','icon',null,'Facebook sayfamızın takipçisi',51),
 ('twitter','X / Twitter Takipçisi','🐦','#1d9bf0','icon',null,'X hesabımızın takipçisi',52),
 ('instagram','Instagram Takipçisi','📸','#e1306c','icon',null,'Instagram hesabımızın takipçisi',53),
 ('youtube','YouTube Takipçisi','▶️','#ff0000','icon',null,'YouTube kanalımızın abonesi',54),
 ('google','Google Takipçisi','🔎','#4285f4','icon',null,'Google haberlerimizin takipçisi',55),
 ('takipci','Takipçi','👣','#a855f7','icon','following>=1','Bir üyeyi takip etti',60),
 ('takipci-100','100 ve Üzeri Takipçi','🌟','#f97316','icon','followers>=100','100 veya daha fazla takipçiye ulaştı',61),
 ('ilk-mesaj','İlk Mesaj','💬','#64748b','icon','posts>=1','Foruma ilk mesajını yazdı',70),
 ('mesaj-100','100 Mesaj','💯','#f59e0b','icon','posts>=100','100 mesaja ulaştı',71),
 ('mesaj-500','500 Mesaj','🔥','#f97316','icon','posts>=500','500 mesaja ulaştı',72),
 ('mesaj-1000','1000 Mesaj','🏆','#eab308','icon','posts>=1000','1000 mesaja ulaştı',73),
 ('konu-10','10 Konu','📝','#0ea5e9','icon','topics>=10','10 konu açtı',74),
 ('konu-100','100 Konu','🗂️','#0284c7','icon','topics>=100','100 konu açtı',75),
 ('begeni-100','100 Beğeni','👍','#22c55e','icon','likes>=100','100 beğeni aldı',76),
 ('begeni-1000','1000 Beğeni','❤️','#ef4444','icon','likes>=1000','1000 beğeni aldı',77),
 ('kidem-1','1 Yıllık Üye','🎂','#a855f7','icon','days>=365','1 yıldır forumda',80),
 ('kidem-5','5 Yıllık Üye','🏅','#7c3aed','icon','days>=1825','5 yıldır forumda',81)
on conflict (id) do update set name = excluded.name, icon = excluded.icon, color = excluded.color,
  style = excluded.style, auto_rule = excluded.auto_rule, description = excluded.description, sort = excluded.sort;

-- Mevcut üyelere otomatik rozetleri dağıt
select public.award_auto_badges(id) from public.profiles;
