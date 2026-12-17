-- Günlük seri (art arda giriş günü) ve üyeler arası el sallama.
-- Yalnızca yeni nesne ekler; mevcut tablolar değişmez. Tekrar çalıştırmak güvenlidir.
begin;

create table if not exists public.user_streaks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  current_days int not null default 1 check (current_days > 0),
  best_days int not null default 1 check (best_days > 0),
  last_day date not null
);

create table if not exists public.waves (
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id, day),
  check (from_id <> to_id)
);
create index if not exists waves_to_idx on public.waves (to_id);

-- Tablolara doğrudan erişim yok: her şey aşağıdaki fonksiyonlardan geçer
alter table public.user_streaks enable row level security;
alter table public.waves enable row level security;
revoke all on public.user_streaks, public.waves from anon, authenticated;

drop trigger if exists guard_sanction on public.waves;
create trigger guard_sanction before insert on public.waves for each row execute function public.guard_sanction();

create or replace function public.tr_today() returns date
language sql stable set search_path = public as $$ select (now() at time zone 'Europe/Istanbul')::date $$;

-- Giriş yapan üyenin serisini bugüne taşır; aynı gün tekrar çağrılırsa değişmez
create or replace function public.touch_streak() returns table (current_days int, best_days int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare d date := tr_today();
begin
  if auth.uid() is null then raise exception 'Giriş yapmalısın'; end if;
  insert into user_streaks as s (user_id, last_day) values (auth.uid(), d)
  on conflict (user_id) do update set
    current_days = case when s.last_day = d then s.current_days when s.last_day = d - 1 then s.current_days + 1 else 1 end,
    best_days = greatest(s.best_days, case when s.last_day = d then s.current_days when s.last_day = d - 1 then s.current_days + 1 else 1 end),
    last_day = d;
  return query select s.current_days, s.best_days from user_streaks s where s.user_id = auth.uid();
end $$;

create or replace function public.streak_board() returns table (username text, avatar_url text, role text, verified boolean, current_days int, best_days int)
language sql stable security definer set search_path = public as $$
  select p.username::text, p.avatar_url::text, p.role::text, p.verified, s.current_days, s.best_days
  from user_streaks s join profiles p on p.id = s.user_id
  where s.last_day >= tr_today() - 1
  order by s.current_days desc, s.best_days desc, p.username limit 50;
$$;

-- Bir üyeye günde bir kez el sallanır; yeni sallandıysa true döner
create or replace function public.wave_to(target uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'Giriş yapmalısın'; end if;
  if target = auth.uid() then raise exception 'Kendine el sallayamazsın'; end if;
  insert into waves (from_id, to_id, day) values (auth.uid(), target, tr_today()) on conflict do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;

create or replace function public.wave_board() returns table (username text, avatar_url text, role text, verified boolean, waves bigint, people bigint)
language sql stable security definer set search_path = public as $$
  select p.username::text, p.avatar_url::text, p.role::text, p.verified, count(*), count(distinct w.from_id)
  from waves w join profiles p on p.id = w.to_id
  group by p.id order by count(*) desc, p.username limit 50;
$$;

revoke all on function public.touch_streak(), public.wave_to(uuid) from public, anon;
grant execute on function public.touch_streak(), public.wave_to(uuid) to authenticated;
grant execute on function public.streak_board(), public.wave_board() to anon, authenticated;

commit;

select proname from pg_proc where proname in ('touch_streak', 'streak_board', 'wave_to', 'wave_board', 'tr_today') order by 1;
