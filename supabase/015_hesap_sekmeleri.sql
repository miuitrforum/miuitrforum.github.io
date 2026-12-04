-- 015: Hesap sekmeleri: imza, gizlilik, yer işaretleri, yok sayılanlar, e-posta tercihi

alter table public.profiles add column if not exists signature text check (signature is null or char_length(signature) <= 500);
alter table public.profiles add column if not exists show_online boolean not null default true;
alter table public.profiles add column if not exists show_follows boolean not null default true;
alter table public.profiles add column if not exists wall_policy text not null default 'all' check (wall_policy in ('all','followers','none'));
alter table public.profiles add column if not exists email_news boolean not null default false;

-- Yer işaretleri
create table if not exists public.bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic_id bigint not null references public.topics(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);
alter table public.bookmarks enable row level security;
drop policy if exists bm_own on public.bookmarks;
create policy bm_own on public.bookmarks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Yok sayılanlar
create table if not exists public.ignores (
  user_id uuid not null references public.profiles(id) on delete cascade,
  ignored_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, ignored_id),
  check (user_id <> ignored_id)
);
alter table public.ignores enable row level security;
drop policy if exists ig_own on public.ignores;
create policy ig_own on public.ignores for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Profil mesajı izni: herkes / yalnızca takip ettiklerim / kimse; yok sayılan kişi de yazamaz
create or replace function public.guard_wall() returns trigger
language plpgsql security definer set search_path = public as $$
declare pol text;
begin
  if new.author_id = new.profile_id or public.is_mod() then return new; end if;
  select wall_policy into pol from profiles where id = new.profile_id;
  if pol = 'none' then raise exception 'Bu üye profil mesajlarını kapatmış.'; end if;
  if pol = 'followers' and not exists (select 1 from follows where follower_id = new.profile_id and following_id = new.author_id) then
    raise exception 'Bu üyenin profiline yalnızca takip ettiği kişiler yazabilir.';
  end if;
  if exists (select 1 from ignores where user_id = new.profile_id and ignored_id = new.author_id) then
    raise exception 'Bu üyenin profiline mesaj yazamazsın.';
  end if;
  return new;
end $$;
drop trigger if exists guard_wall on public.profile_posts;
create trigger guard_wall before insert on public.profile_posts for each row execute function public.guard_wall();

-- Bildirimleri okundu işaretleme (doğrudan update kapalı olduğu için)
create or replace function public.mark_notifications_read() returns void
language sql security definer set search_path = public as $$
  update notifications set read = true where user_id = auth.uid() and read = false;
$$;
revoke execute on function public.mark_notifications_read() from public, anon;
grant execute on function public.mark_notifications_read() to authenticated;

select 'tamam' as sonuc;
