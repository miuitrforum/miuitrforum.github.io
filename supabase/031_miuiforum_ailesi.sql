-- "MF" logolu aile rozeti: adı miuiforum Ailesi, görseli sitenin şu anki logosu
update public.badges
   set name = 'miuiforum Ailesi',
       description = 'miuiforum ailesinin bir parçası',
       image = 'img/badges/miuiforum-ailesi.png'  -- profilecard.js yalniz img/badges/ altini kabul eder
 where id = 'miuitr-ailesi';

-- Tester rozeti: yalniz ad degisti (gorsel ayni)
update public.badges set name = 'miuiforum Tester' where id = 'miuitr-tester';
