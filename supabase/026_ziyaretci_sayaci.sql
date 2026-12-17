-- Ziyaretçi sayacı: yalnızca günlük toplamlar tutulur; IP, kimlik veya kişisel bilgi saklanmaz.
begin;
create table if not exists public.visit_daily (
  day date not null,
  kind text not null check (kind in ('kaynak', 'sayfa')),
  key text not null,
  n int not null default 0,
  primary key (day, kind, key)
);
alter table public.visit_daily enable row level security;
revoke all on public.visit_daily from anon, authenticated;

-- is_new: bu tarayıcının bugünkü ilk açılışı. Bilinmeyen değerler 'diger' altında toplanır, tablo şişmez.
create or replace function public.log_visit(source text, page text, is_new boolean) returns void
language plpgsql security definer set search_path = public as $$
declare d date := tr_today(); s text; p text;
begin
  if is_admin() then return; end if;
  s := case when source in ('google','arama','telegram','whatsapp','facebook','instagram','x','youtube','dogrudan') then source else 'diger' end;
  p := case
    when page ~ '^t:\d{1,9}$' and exists (select 1 from topics where id = substr(page, 3)::bigint) then page
    when page in ('anasayfa','forums','c','f','roms','phones','chips','tools','streaks','waves','new-posts','whats-new','online','search',
      'members','u','account','new','chat','messages','login','register','rules','privacy','contact','help','disclaimer') then page
    else 'diger' end;
  insert into visit_daily as v (day, kind, key, n) values (d, 'sayfa', p, 1)
    on conflict (day, kind, key) do update set n = v.n + 1;
  if is_new then
    insert into visit_daily as v (day, kind, key, n) values (d, 'kaynak', s, 1)
      on conflict (day, kind, key) do update set n = v.n + 1;
  end if;
end $$;

create or replace function public.visit_report(days int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare ilk date := tr_today() - (least(greatest(days, 1), 365) - 1);
begin
  if not is_admin() then raise exception 'Bu sayfayı yalnızca yönetici görebilir.'; end if;
  return json_build_object(
    'gunler', (select coalesce(json_agg(g order by g.day desc), '[]') from (
      select day, coalesce(sum(n) filter (where kind = 'kaynak'), 0) as ziyaretci, coalesce(sum(n) filter (where kind = 'sayfa'), 0) as sayfa
      from visit_daily where day >= ilk group by day) g),
    'kaynaklar', (select coalesce(json_agg(k order by k.n desc), '[]') from (
      select key, sum(n) as n from visit_daily where kind = 'kaynak' and day >= ilk group by key) k),
    'sayfalar', (select coalesce(json_agg(p order by p.n desc), '[]') from (
      select v.key, sum(v.n) as n, (select title from topics t where v.key = 't:' || t.id) as title
      from visit_daily v where v.kind = 'sayfa' and v.day >= ilk group by v.key order by 2 desc limit 20) p));
end $$;
revoke all on function public.visit_report(int) from public, anon;
grant execute on function public.visit_report(int) to authenticated;
grant execute on function public.log_visit(text, text, boolean) to anon, authenticated;
commit;
