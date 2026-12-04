-- Doğum tarihi gizliliği: tarih artık yalnızca sahibine ve yöneticiye açık ayrı bir tabloda.
-- Diğer üyeler yalnızca yaşı görür (profile_age), o da "doğum yılını göster" açıksa.

create table if not exists public.profile_private (
  id uuid primary key references public.profiles(id) on delete cascade,
  birth_date date
);
alter table public.profile_private enable row level security;

drop policy if exists "own_read" on public.profile_private;
create policy "own_read" on public.profile_private for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists "own_insert" on public.profile_private;
create policy "own_insert" on public.profile_private for insert to authenticated
  with check (id = auth.uid() or public.is_admin());
drop policy if exists "own_update" on public.profile_private;
create policy "own_update" on public.profile_private for update to authenticated
  using (id = auth.uid() or public.is_admin());

-- Doğum tarihi bir kez girilince yalnızca yönetici değiştirebilir
create or replace function public.protect_private() returns trigger
language plpgsql as $$
begin
  if not public.is_admin() and old.birth_date is not null then new.birth_date := old.birth_date; end if;
  return new;
end $$;
drop trigger if exists protect_private on public.profile_private;
create trigger protect_private before update on public.profile_private
  for each row execute function public.protect_private();

-- Mevcut tarihleri taşı, sonra açık sütunu kaldır
insert into public.profile_private (id, birth_date)
  select id, birth_date from public.profiles where birth_date is not null
  on conflict (id) do update set birth_date = excluded.birth_date;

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

alter table public.profiles drop column if exists birth_date;

-- Herkese açık yaş: profil satırından hesaplanan alan (PostgREST: select=*,profile_age)
create or replace function public.profile_age(p public.profiles) returns int
language sql stable security definer set search_path = public as $$
  select case when p.show_birth_year is false then null
    else date_part('year', age(current_date, pp.birth_date))::int end
  from public.profile_private pp where pp.id = p.id;
$$;
grant execute on function public.profile_age(public.profiles) to anon, authenticated;

select count(*) as tasinan from public.profile_private;
