-- 005: Windows 10'da görünmeyen yeni emoji ikonlarını her yerde görünenlerle değiştir
update public.forums set icon = '🆘' where slug = 'yardim';
update public.forums set icon = '🔌' where slug = 'xposed';
update public.forums set icon = '🧰' where slug = 'diger-recovery';
select slug, icon from public.forums where slug in ('yardim','xposed','diger-recovery');
