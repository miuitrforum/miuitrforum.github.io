-- Açıkça etiketli, yapay zekâ destekli 6 editör hesabı ve günde 5-10 cevap yayınlayan zamanlayıcı.
-- Cevaplar gerçek yayın saatini taşır. Hesaplara giriş yapılamaz. Tekrar çalıştırmak güvenlidir.
-- Durdur:  update public.editor_settings set enabled = false;
-- Kaldır:  delete from auth.users where email like '%@editor.invalid';   (cevapları da siler)
create extension if not exists pg_cron;

begin;

alter table public.profiles add column if not exists is_editor boolean not null default false;

-- Üyeler bu işareti kendilerine koyamaz veya kaldıramaz
create or replace function public.protect_is_editor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.is_editor := false; else new.is_editor := old.is_editor; end if;
  return new;
end $$;
drop trigger if exists protect_is_editor on public.profiles;
create trigger protect_is_editor before insert or update on public.profiles
  for each row when (auth.uid() is not null) execute function public.protect_is_editor();

insert into public.badges (id, name, icon, color, style, auto_rule, description, sort)
values ('yz-editor', 'Editör · Yapay zekâ destekli', '🤖', '#0e7490', 'bar', null, 'Site ekibinin yapay zekâ destekli içerik hesabı; gerçek bir üye değildir', 1)
on conflict (id) do update set name = excluded.name, icon = excluded.icon, color = excluded.color, style = excluded.style, description = excluded.description;

-- Editörler üyelere ait otomatik rozetleri almaz
create or replace function public.guard_editor_badge() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.badge_id <> 'yz-editor' and exists (select 1 from profiles where id = new.user_id and is_editor) then return null; end if;
  return new;
end $$;
drop trigger if exists guard_editor_badge on public.user_badges;
create trigger guard_editor_badge before insert on public.user_badges for each row execute function public.guard_editor_badge();

-- Hesaplar: şifresiz ve girişe kapalı
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, banned_until, confirmation_token, recovery_token, email_change, email_change_token_new)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', v.slug || '@editor.invalid', '',
  '{"provider":"email","providers":["email"]}', jsonb_build_object('username', v.username), now(), now(), now() + interval '100 years', '', '', '', ''
from (values ('hyperos','Editor_HyperOS'), ('redmipoco','Editor_RedmiPoco'), ('kamera','Editor_Kamera'),
             ('pil','Editor_Pil'), ('oyun','Editor_Oyun'), ('uygulama','Editor_Uygulama')) v(slug, username)
where not exists (select 1 from auth.users u where u.email = v.slug || '@editor.invalid');

update public.profiles p set is_editor = true, title = v.alan || ' · Yapay zekâ destekli editör',
  avatar_url = 'https://miuiforum.tr/img/editor/' || v.slug || '.webp',
  bio = 'MIUITR Forum ekibinin ' || v.alan || ' konularındaki yapay zekâ destekli içerik hesabıdır. Gerçek bir üye değildir. Hatalı bilgi görürsen konuya yaz, düzeltelim.',
  wall_policy = 'none', show_birthday = false, show_birth_year = false
from (values ('hyperos','HyperOS ve güncelleme'), ('redmipoco','Redmi ve POCO'), ('kamera','Kamera'),
             ('pil','Pil ve şarj'), ('oyun','Oyun ve performans'), ('uygulama','Uygulama')) v(slug, alan)
join auth.users u on u.email = v.slug || '@editor.invalid'
where p.id = u.id;

insert into public.user_badges (user_id, badge_id) select id, 'yz-editor' from public.profiles where is_editor on conflict do nothing;
delete from public.user_badges b using public.profiles p where p.id = b.user_id and p.is_editor and b.badge_id <> 'yz-editor';

-- Cevap havuzu ve açma/kapama ayarı (dışarıya kapalı)
create table if not exists public.editor_replies (
  id bigserial primary key,
  sort int not null,
  editor_id uuid not null references public.profiles(id) on delete cascade,
  topic_id bigint not null references public.topics(id) on delete cascade,
  body text not null,
  posted_at timestamptz,
  post_id bigint
);
create unique index if not exists editor_replies_tekil on public.editor_replies (topic_id, md5(body));
create table if not exists public.editor_settings (id boolean primary key default true check (id), enabled boolean not null default true);
insert into public.editor_settings default values on conflict do nothing;
alter table public.editor_replies enable row level security;
alter table public.editor_settings enable row level security;
revoke all on public.editor_replies, public.editor_settings from anon, authenticated;

-- 10 dakikada bir çağrılır. Günlük hedef 5-10; 09:00-23:30 arasına rastgele yayılır.
create or replace function public.publish_editor_reply() returns bigint
language plpgsql security definer set search_path = public as $$
declare
  yerel timestamp := now() at time zone 'Europe/Istanbul';
  hedef int; yapilan int; kalan_tur numeric; r record; yeni bigint;
begin
  if not (select enabled from editor_settings) or yerel::time not between '09:00' and '23:30' then return null; end if;
  hedef := 5 + abs(hashtext('editor' || yerel::date)) % 6;
  select count(*) into yapilan from editor_replies where (posted_at at time zone 'Europe/Istanbul')::date = yerel::date;
  if yapilan >= hedef then return null; end if;
  kalan_tur := greatest(1, ceil(extract(epoch from (time '23:30' - yerel::time)) / 600));
  if random() > (hedef - yapilan) / kalan_tur then return null; end if;

  select q.* into r from editor_replies q join topics t on t.id = q.topic_id join forums f on f.id = t.forum_id
   where q.posted_at is null and not t.locked and not f.staff_only
   order by q.sort limit 1 for update of q skip locked;
  if not found then return null; end if;

  insert into posts (topic_id, author_id, body) values (r.topic_id, r.editor_id, r.body) returning id into yeni;
  update editor_replies set posted_at = now(), post_id = yeni where id = r.id;
  return yeni;
end $$;
revoke all on function public.publish_editor_reply() from public, anon, authenticated;

-- Üye sayısı ve "son üye" yalnızca gerçek üyeleri gösterir
create or replace function public.forum_stats() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'topics', (select count(*) from topics),
    'posts', (select count(*) from posts),
    'users', (select count(*) from profiles where not is_editor),
    'newest', (select username from profiles where not is_editor order by created_at desc limit 1));
$$;

commit;

select cron.schedule('editor-cevaplari', '*/10 * * * *', 'select public.publish_editor_reply()');
