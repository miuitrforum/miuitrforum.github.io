-- 012: Takım rozetleri (Tercihler > Takımın). Seçen üye o takımın rozetini alır;
-- takım değişince eski takım rozeti düşer.

alter table public.profiles drop constraint if exists profiles_team_check;
alter table public.profiles add constraint profiles_team_check check (team is null or team in (
  'galatasaray','fenerbahce','besiktas','trabzonspor','erzurumspor','sivasspor','basaksehir','kasimpasa',
  'kocaelispor','kayserispor','amedspor','antalyaspor','real-madrid','barcelona','psg','arsenal','bayern',
  'chelsea','inter','liverpool','man-united','man-city','diger'));

insert into public.badges (id, name, icon, color, style, auto_rule, description, task, image, sort)
select k, n, i, c, 'icon', 'team=' || k, n || ' taraftarı', 'Tercihler sayfasında takımını ' || n || ' seç', null, s
from (values
  ('fenerbahce','Fenerbahçe','🐤','#1e3a8a',30), ('besiktas','Beşiktaş','🦅','#111827',31),
  ('trabzonspor','Trabzonspor','🌊','#7f1d1d',32), ('erzurumspor','Erzurumspor','🏔️','#1d4ed8',33),
  ('sivasspor','Sivasspor','⚔️','#dc2626',34), ('basaksehir','Başakşehir','🦉','#ea580c',35),
  ('kasimpasa','Kasımpaşa','⚓','#1e40af',36), ('kocaelispor','Kocaelispor','🌲','#15803d',37),
  ('kayserispor','Kayserispor','🌋','#ca8a04',38), ('amedspor','Amedspor','🌿','#16a34a',39),
  ('antalyaspor','Antalyaspor','☀️','#dc2626',40), ('real-madrid','Real Madrid','👑','#b8860b',41),
  ('barcelona','Barcelona','🔵','#a50044',42), ('psg','Paris Saint-Germain','🗼','#1e3a8a',43),
  ('arsenal','Arsenal','🎯','#ef0107',44), ('bayern','Bayern Münih','🏰','#dc052d',45),
  ('chelsea','Chelsea','🦁','#034694',46), ('inter','Inter','🐍','#0068a8',47),
  ('liverpool','Liverpool','🐦','#c8102e',48), ('man-united','Manchester United','😈','#da291c',49),
  ('man-city','Manchester City','⛵','#6cabdd',50)
) as t(k, n, i, c, s)
on conflict (id) do update set name = excluded.name, icon = excluded.icon, color = excluded.color,
  auto_rule = excluded.auto_rule, description = excluded.description, task = excluded.task;

-- Takım değişince eski takım rozetini kaldır (yenisi award_auto_badges ile verilir)
create or replace function public.team_badge_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.team is distinct from old.team then
    delete from user_badges ub using badges b
     where ub.user_id = new.id and ub.badge_id = b.id
       and b.auto_rule like 'team=%' and b.auto_rule <> 'team=' || coalesce(new.team, '');
  end if;
  return new;
end $$;
drop trigger if exists team_badge_sync on public.profiles;
create trigger team_badge_sync after update of team on public.profiles
  for each row execute function public.team_badge_sync();
