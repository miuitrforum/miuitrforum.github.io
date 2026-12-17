-- 022: FMKOS Prime kendi kategorisinde; üyeler yalnızca bu ROM için konu açabilir.
-- Hiçbir konu/mesaj silinmez veya taşınmaz. Resmî ROM konularının olduğu bölüm yönetime kilitli kalır,
-- üyeler altındaki iki yeni bölümde konu açar ve cevap yazar. Birden fazla çalıştırılabilir.
begin;

insert into public.categories (name, sort)
select 'FMKOS Prime', 0 where not exists (select 1 from public.categories where name = 'FMKOS Prime');

update public.forums set
  category_id = (select id from public.categories where name = 'FMKOS Prime'),
  name = 'FMKOS Prime', sort = 1,
  description = 'Forumun resmî ROM''u: yayınlar, sürüm notları ve indirme sayfaları. Soru ve deneyimlerin için alt bölümleri kullan.'
where slug = 'fmkos-prime';

insert into public.forums (category_id, parent_id, slug, name, description, icon, sort, is_rom, staff_only)
select p.category_id, p.id, v.slug, v.name, v.descr, v.icon, v.sort, false, false
from public.forums p, (values
  ('fmkos-yardim', 'Soru ve Yardım', 'FMKOS Prime kurulumu, güncelleme ve sorun çözümü. Yalnızca FMKOS Prime konuları.', '🛟', 1),
  ('fmkos-deneyim', 'Deneyim ve Öneriler', 'FMKOS Prime kullananların yorumları, ekran görüntüleri ve önerileri.', '💬', 2)
) as v(slug, name, descr, icon, sort)
where p.slug = 'fmkos-prime' and not exists (select 1 from public.forums f where f.slug = v.slug);

-- Diğer ROM'lar: Ana sayfa › Özel Yazılımlar (ROM) › Custom ROM › Xiaomi.eu / … / Diğer
update public.categories set name = 'Özel Yazılımlar (ROM)' where id = 2;
update public.forums set name = 'Custom ROM' where slug = 'diger-rom';

commit;

select c.name as kategori, p.name as ust_bolum, f.name as bolum, f.staff_only, f.topic_count
from public.forums f join public.categories c on c.id = f.category_id left join public.forums p on p.id = f.parent_id
where c.sort in (0, 2) order by c.sort, coalesce(p.sort, f.sort), f.parent_id nulls first, f.sort;
