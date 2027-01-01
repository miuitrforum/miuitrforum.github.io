-- 030: Zamanlanmış konu yayını (kurucu hesabı adına, günde 12 konu)
-- Kuyruğa giren konular pg_cron ile 09:17-20:17 (TR) arasında saat başı birer birer yayınlanır.
-- Yapay zekâ editör hesapları KULLANILMAZ; konu sahibi kurucu hesaptır.

create table if not exists public.konu_kuyrugu (
  id bigserial primary key,
  forum_id bigint not null references public.forums(id),
  title text not null check (char_length(title) between 5 and 140),
  tags text[] not null default '{}',
  body text not null,
  kaynak text,                       -- içerik dosyasının adı (ör. 301.md), tekrar yüklemeyi önler
  yayinlandi_at timestamptz,
  topic_id bigint references public.topics(id) on delete set null,
  hata text,
  created_at timestamptz not null default now(),
  unique (kaynak)
);
alter table public.konu_kuyrugu enable row level security;   -- politika yok: yalnız sunucu tarafı
revoke all on public.konu_kuyrugu from anon, authenticated;

create table if not exists public.kuyruk_ayar (
  id int primary key default 1 check (id = 1),
  acik boolean not null default true,
  yazar uuid not null,
  gunluk_sinir int not null default 12
);
alter table public.kuyruk_ayar enable row level security;
revoke all on public.kuyruk_ayar from anon, authenticated;
insert into public.kuyruk_ayar (id, yazar) values (1, '8aff2c79-6ce3-41b7-9977-3b7530ea930c')
  on conflict (id) do nothing;

create or replace function public.kuyruktan_yayinla() returns bigint
language plpgsql security definer set search_path = public as $$
declare a record; k record; tid bigint; bugun int;
begin
  select * into a from kuyruk_ayar where id = 1;
  if not found or not a.acik then return null; end if;
  select count(*) into bugun from konu_kuyrugu
    where yayinlandi_at >= date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
  if bugun >= a.gunluk_sinir then return null; end if;

  select * into k from konu_kuyrugu where yayinlandi_at is null and hata is null
    order by id limit 1 for update skip locked;
  if not found then return null; end if;

  -- Konu, kurucu hesap oturum açmış gibi eklenir (yetki denetimleri normal işler)
  perform set_config('request.jwt.claims', json_build_object('sub', a.yazar, 'role', 'authenticated')::text, true);
  perform set_config('app.sys', '1', true);
  begin
    insert into topics (forum_id, author_id, last_poster_id, title, tags)
      values (k.forum_id, a.yazar, a.yazar, k.title, k.tags) returning id into tid;
    insert into posts (topic_id, author_id, body) values (tid, a.yazar, k.body);
    update konu_kuyrugu set yayinlandi_at = now(), topic_id = tid where id = k.id;
  exception when others then
    update konu_kuyrugu set hata = left(sqlerrm, 500) where id = k.id;
    tid := null;
  end;
  perform set_config('request.jwt.claims', '', true);
  return tid;
end $$;
revoke all on function public.kuyruktan_yayinla() from public, anon, authenticated;

-- Durum görünümü (yalnız SQL editöründen okunur)
create or replace view public.kuyruk_durumu with (security_invoker = true) as
select count(*) filter (where yayinlandi_at is null and hata is null) as bekleyen,
       count(*) filter (where yayinlandi_at is not null) as yayinlanan,
       count(*) filter (where hata is not null) as hatali,
       max(yayinlandi_at) as son_yayin
from public.konu_kuyrugu;
revoke all on public.kuyruk_durumu from anon, authenticated;

-- 06:17-17:17 UTC = 09:17-20:17 Türkiye, saat başı bir konu (günde 12)
select cron.unschedule(jobid) from cron.job where jobname = 'konu-kuyrugu';
select cron.schedule('konu-kuyrugu', '17 6-17 * * *', $$select public.kuyruktan_yayinla();$$);
