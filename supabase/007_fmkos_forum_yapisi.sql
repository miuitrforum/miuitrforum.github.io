-- Referans yapı: Özel Yazılımlar > FMKOS Prime (yalnızca yönetim) / HyperOS 4 / HyperOS 3 / Diğer (alt forumlarıyla)
alter table public.forums add column if not exists staff_only boolean not null default false;

update public.categories set name = 'FMKOS Prime ve Özel Yazılımlar' where id = 2;

insert into public.forums (category_id, slug, name, description, icon, sort, is_rom, staff_only)
select 2, v.slug, v.name, v.descr, v.icon, v.sort, true, v.staff
from (values
  ('fmkos-prime', 'FMKOS Prime', 'Forumun resmî ROM''u. Xiaomi 17 Pro, 17 Pro Max ve 17 Ultra için lisanslı, Türkçe, kararlı global ROM.', '🏆', 0, true),
  ('hyperos-4', 'HyperOS 4', 'HyperOS 4 tabanlı yazılımlar hakkında soru, deneyim ve tartışmalar.', '🟣', 1, false),
  ('hyperos-3', 'HyperOS 3', 'HyperOS 3 tabanlı yazılımlar hakkında soru, deneyim ve tartışmalar.', '🔴', 2, false),
  ('diger-rom', 'Diğer', 'Xiaomi.eu, HyperTN, EliteRoms, port, AOSP, GSI ve diğer özel yazılımlar.', '🧩', 3, false)
) as v(slug, name, descr, icon, sort, staff)
where not exists (select 1 from public.forums f where f.slug = v.slug);

-- Eski özel ROM bölümleri "Diğer" altına (tek seviye alt forum)
update public.forums set parent_id = (select id from public.forums where slug = 'diger-rom'), sort = x.s
from (values ('hyperos-mod', 1), ('xiaomi-eu', 2), ('hypertn-elite', 3), ('hyperos-port', 4), ('aosp', 5), ('gsi', 6), ('coloros-flyme', 7)) as x(slug, s)
where forums.slug = x.slug;

-- FMKOS Prime konuları kendi forumuna (koruma tetikleyicisi bu işlem için atlanır; ayar yalnızca bu işlemde geçerli)
select set_config('app.sys', '1', true);
update public.topics set forum_id = (select id from public.forums where slug = 'fmkos-prime') where id in (16, 17, 18);

-- Sayaçları yeniden hesapla
update public.forums f set
  topic_count = (select count(*) from public.topics t where t.forum_id = f.id),
  post_count = (select count(*) from public.posts p join public.topics t on t.id = p.topic_id where t.forum_id = f.id),
  last_topic_id = (select t.id from public.topics t where t.forum_id = f.id order by t.last_post_at desc limit 1);

select set_config('app.sys', '0', true);

-- Yalnızca yönetimin konu açabildiği forumlar
create or replace function public.guard_staff_forum() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from forums where id = new.forum_id and staff_only) and not is_admin() then
    raise exception 'Bu bölümde yalnızca yönetim konu açabilir.';
  end if;
  return new;
end $$;
drop trigger if exists guard_staff_forum on public.topics;
create trigger guard_staff_forum before insert or update of forum_id on public.topics
  for each row execute function public.guard_staff_forum();

select string_agg(slug || ':' || coalesce(parent_id::text, '-') || ':' || topic_count, ', ' order by sort) as sonuc
from public.forums where category_id = 2;
