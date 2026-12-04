-- 011: Profil mesajları (üyelerin birbirinin profil duvarına yazması)
create table if not exists public.profile_posts (
  id bigserial primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists profile_posts_profile_idx on public.profile_posts (profile_id, created_at desc);
create index if not exists profile_posts_recent_idx on public.profile_posts (created_at desc);

alter table public.profile_posts enable row level security;
drop policy if exists pp_read on public.profile_posts;
create policy pp_read on public.profile_posts for select using (true);
drop policy if exists pp_ins on public.profile_posts;
create policy pp_ins on public.profile_posts for insert to authenticated with check (author_id = auth.uid());
drop policy if exists pp_del on public.profile_posts;
create policy pp_del on public.profile_posts for delete to authenticated
  using (author_id = auth.uid() or profile_id = auth.uid() or is_mod());
-- düzenleme yok: update izni verilmez

-- Spam sınırı: dakikada 5 profil mesajı (moderatörler hariç)
create or replace function public.guard_profile_post() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() and (select count(*) from profile_posts where author_id = new.author_id
      and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Çok hızlı yazıyorsun, biraz bekle (rate limit).';
  end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists guard_profile_post on public.profile_posts;
create trigger guard_profile_post before insert on public.profile_posts for each row execute function public.guard_profile_post();

grant select on public.profile_posts to anon, authenticated;
grant insert, delete on public.profile_posts to authenticated;
grant usage on sequence public.profile_posts_id_seq to authenticated;
