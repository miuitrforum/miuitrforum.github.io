-- 018: Tam yetki yalnızca site kurucusunda (QaFaDaR). Rol, mavi tik, kullanıcı adı, rozet ve
-- kart (ban/susturma) işlemlerini yalnızca kurucu yapabilir. Kurucuya kimse yaptırım uygulayamaz.

create or replace function public.is_founder() returns boolean
language sql stable as $$
  select auth.uid() = '8aff2c79-6ce3-41b7-9977-3b7530ea930c'::uuid
$$;

-- Profil koruması: yetki alanlarını yalnızca kurucu değiştirebilir
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if pg_trigger_depth() > 1 or current_setting('app.sys', true) = '1' then return new; end if;
  new.post_count := old.post_count; new.like_count := old.like_count; new.created_at := old.created_at;
  new.topic_count := old.topic_count; new.follower_count := old.follower_count; new.following_count := old.following_count;
  if not public.is_founder() then
    new.role := old.role; new.verified := old.verified; new.username := old.username;
    new.banned_until := old.banned_until; new.muted_until := old.muted_until; new.sanction_reason := old.sanction_reason;
  end if;
  -- kurucunun kendi rolü düşürülemez
  if old.id = '8aff2c79-6ce3-41b7-9977-3b7530ea930c'::uuid then new.role := 'admin'; end if;
  return new;
end $$;

-- Rozet verme / alma yalnızca kurucu (otomatik rozetler sistem tarafından verilmeye devam eder)
drop policy if exists "admin_all" on public.user_badges;
drop policy if exists "founder_all" on public.user_badges;
create policy "founder_all" on public.user_badges for all using (public.is_founder()) with check (public.is_founder());

-- Kart (ban / susturma) yalnızca kurucu
create or replace function public.admin_sanction(target uuid, kind text, days int default 0, reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare until timestamptz := case when coalesce(days, 0) > 0 then now() + make_interval(days => days) else 'infinity'::timestamptz end;
begin
  if not is_founder() then raise exception 'Bu işlemi yalnızca site kurucusu yapabilir.'; end if;
  if target = '8aff2c79-6ce3-41b7-9977-3b7530ea930c'::uuid then raise exception 'Site kurucusuna kart verilemez.'; end if;
  if kind = 'ban' then
    update profiles set banned_until = until, sanction_reason = left(reason, 300) where id = target;
    insert into user_badges (user_id, badge_id) values (target, 'kirmizi-kart') on conflict do nothing;
  elsif kind = 'mute' then
    update profiles set muted_until = until, sanction_reason = left(reason, 300) where id = target;
    insert into user_badges (user_id, badge_id) values (target, 'sari-kart') on conflict do nothing;
  elsif kind = 'unban' then
    update profiles set banned_until = null where id = target;
    delete from user_badges where user_id = target and badge_id = 'kirmizi-kart';
  elsif kind = 'unmute' then
    update profiles set muted_until = null where id = target;
    delete from user_badges where user_id = target and badge_id = 'sari-kart';
  else raise exception 'Geçersiz işlem.'; end if;
end $$;

select 'tamam' as sonuc;
