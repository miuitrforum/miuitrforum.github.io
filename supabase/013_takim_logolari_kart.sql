-- 013: Takım logoları (img/badges/*.png), yeni takımlar, kırmızı kart (ban) ve sarı kart (susturma)

-- 1) Takım listesi
alter table public.profiles drop constraint if exists profiles_team_check;
alter table public.profiles add constraint profiles_team_check check (team is null or team in (
  'galatasaray','fenerbahce','besiktas','trabzonspor','basaksehir','kasimpasa','antalyaspor','kayserispor','sivasspor',
  'kocaelispor','erzurumspor','amedspor','alanyaspor','bursaspor','goztepe','konyaspor','rizespor','samsunspor',
  'eyupspor','gaziantep','genclerbirligi','corumspor',
  'real-madrid','barcelona','psg','bayern','inter','milan','arsenal','chelsea','liverpool','man-united','man-city','diger'));

-- 2) Takım rozetleri: logolu olanlar görsel, logosu gelmeyenler (Trabzonspor, Antalyaspor, Sivasspor) simge ile
insert into public.badges (id, name, icon, color, style, auto_rule, description, task, image, sort)
select k, n, i, c, 'icon', 'team=' || k, n || ' taraftarı', 'Tercihler sayfasında takımını ' || n || ' seç',
       case when img then 'img/badges/' || k || '.png' end, s
from (values
  ('fenerbahce','Fenerbahçe','🐤','#1e3a8a',30,true), ('besiktas','Beşiktaş','🦅','#111827',31,true),
  ('trabzonspor','Trabzonspor','🌊','#7f1d1d',32,false), ('basaksehir','Başakşehir','🦉','#ea580c',33,true),
  ('kasimpasa','Kasımpaşa','⚓','#1e40af',34,true), ('antalyaspor','Antalyaspor','☀️','#dc2626',35,false),
  ('kayserispor','Kayserispor','🌋','#ca8a04',36,true), ('sivasspor','Sivasspor','⚔️','#dc2626',37,false),
  ('kocaelispor','Kocaelispor','🌲','#15803d',38,true), ('erzurumspor','Erzurumspor','🏔️','#1d4ed8',39,true),
  ('amedspor','Amedspor','🌿','#16a34a',40,true), ('alanyaspor','Alanyaspor','🍊','#f97316',41,true),
  ('bursaspor','Bursaspor','🐊','#15803d',42,true), ('goztepe','Göztepe','⚡','#facc15',43,true),
  ('konyaspor','Konyaspor','🦅','#15803d',44,true), ('rizespor','Çaykur Rizespor','🍵','#16a34a',45,true),
  ('samsunspor','Samsunspor','🔴','#dc2626',46,true), ('eyupspor','Eyüpspor','🟣','#7c3aed',47,true),
  ('gaziantep','Gaziantep FK','🔴','#b91c1c',48,true), ('genclerbirligi','Gençlerbirliği','⚫','#b91c1c',49,true),
  ('corumspor','Çorumspor','🔴','#b91c1c',50,true),
  ('real-madrid','Real Madrid','👑','#b8860b',60,true), ('barcelona','Barcelona','🔵','#a50044',61,true),
  ('psg','Paris Saint-Germain','🗼','#1e3a8a',62,true), ('bayern','Bayern Münih','🏰','#dc052d',63,true),
  ('inter','Inter','🐍','#0068a8',64,true), ('milan','AC Milan','😈','#c8102e',65,true),
  ('arsenal','Arsenal','🎯','#ef0107',66,true), ('chelsea','Chelsea','🦁','#034694',67,true),
  ('liverpool','Liverpool','🐦','#c8102e',68,true), ('man-united','Manchester United','😈','#da291c',69,true),
  ('man-city','Manchester City','⛵','#6cabdd',70,true)
) as t(k, n, i, c, s, img)
on conflict (id) do update set name = excluded.name, icon = excluded.icon, color = excluded.color, image = excluded.image,
  auto_rule = excluded.auto_rule, description = excluded.description, task = excluded.task, sort = excluded.sort;

-- 3) Kart rozetleri (otomatik değil; yönetici yaptırımı verince eklenir)
insert into public.badges (id, name, icon, color, style, auto_rule, description, task, image, sort) values
 ('kirmizi-kart','Kırmızı Kart','🟥','#dc2626','icon',null,'Forumdan uzaklaştırıldı (ban)','Kurallara uymamak','img/badges/kirmizi-kart.png',90),
 ('sari-kart','Sarı Kart','🟨','#eab308','icon',null,'Susturuldu: bir süre yazı yazamaz','Kurallara uymamak','img/badges/sari-kart.png',91)
on conflict (id) do update set name = excluded.name, icon = excluded.icon, color = excluded.color, image = excluded.image,
  description = excluded.description, task = excluded.task, sort = excluded.sort;

-- 4) Yaptırım alanları (yalnızca yönetici değiştirebilir)
alter table public.profiles add column if not exists banned_until timestamptz;
alter table public.profiles add column if not exists muted_until timestamptz;
alter table public.profiles add column if not exists sanction_reason text check (sanction_reason is null or char_length(sanction_reason) <= 300);

create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if pg_trigger_depth() > 1 or current_setting('app.sys', true) = '1' then return new; end if;
  new.post_count := old.post_count; new.like_count := old.like_count; new.created_at := old.created_at;
  new.topic_count := old.topic_count; new.follower_count := old.follower_count; new.following_count := old.following_count;
  if not public.is_admin() then
    new.role := old.role; new.verified := old.verified; new.username := old.username;
    new.banned_until := old.banned_until; new.muted_until := old.muted_until; new.sanction_reason := old.sanction_reason;
  end if;
  return new;
end $$;

-- 5) Yazma engeli: banlı (kırmızı kart) hiçbir şey yapamaz; susturulmuş (sarı kart) yazı yazamaz
create or replace function public.guard_sanction() returns trigger
language plpgsql security definer set search_path = public as $$
declare p profiles%rowtype;
begin
  select * into p from profiles where id = auth.uid();
  if not found then return new; end if;
  if p.banned_until is not null and p.banned_until > now() then
    raise exception 'Hesabın forumdan uzaklaştırıldı (kırmızı kart). Bitiş: %', to_char(p.banned_until at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI');
  end if;
  if TG_TABLE_NAME in ('posts','topics','chat_messages','profile_posts')
     and p.muted_until is not null and p.muted_until > now() then
    raise exception 'Susturuldun (sarı kart), şu an yazı yazamazsın. Bitiş: %', to_char(p.muted_until at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI');
  end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['posts','topics','chat_messages','profile_posts','likes','follows'] loop
    execute format('drop trigger if exists guard_sanction on public.%I', t);
    execute format('create trigger guard_sanction before insert on public.%I for each row execute function public.guard_sanction()', t);
  end loop;
end $$;

-- 6) Yönetici işlemi: kind = 'ban' | 'mute' | 'unban' | 'unmute'; days = 0 ise süresiz
create or replace function public.admin_sanction(target uuid, kind text, days int default 0, reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare until timestamptz := case when coalesce(days, 0) > 0 then now() + make_interval(days => days) else 'infinity'::timestamptz end;
begin
  if not is_admin() then raise exception 'Bu işlem için yönetici olmalısın.'; end if;
  if exists (select 1 from profiles where id = target and role = 'admin') then raise exception 'Yöneticiye kart verilemez.'; end if;
  if kind = 'ban' then
    update profiles set banned_until = until, sanction_reason = left(reason, 300) where id = target;
    insert into user_badges (user_id, badge_id) values (target, 'kirmizi-kart') on conflict do nothing;
  elsif kind = 'mute' then
    update profiles set muted_until = until, sanction_reason = left(reason, 300) where id = target;
    insert into user_badges (user_id, badge_id) values (target, 'sari-kart') on conflict do nothing;
  elsif kind = 'unban' then
    update profiles set banned_until = null where id = target;
    delete from user_badges where user_id = target and badge_id = 'kirmizi-kart';
  elsif kind = 'unmute' then
    update profiles set muted_until = null where id = target;
    delete from user_badges where user_id = target and badge_id = 'sari-kart';
  else raise exception 'Geçersiz işlem'; end if;
end $$;
revoke execute on function public.admin_sanction(uuid, text, int, text) from public, anon;
grant execute on function public.admin_sanction(uuid, text, int, text) to authenticated;
