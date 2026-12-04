-- Güvenlik denetimi düzeltmeleri (2026-12-04)

-- 1) Yaş: gizlilik ayarı istemcinin gönderdiği satırdan değil, tablodan okunur
create or replace function public.profile_age(p public.profiles) returns int
language sql stable security definer set search_path = public as $$
  select case when pr.show_birth_year is false then null
    else date_part('year', age(current_date, pp.birth_date))::int end
  from public.profiles pr join public.profile_private pp on pp.id = pr.id
  where pr.id = p.id;
$$;

-- 2) Otomatik rozet: giriş yapmamış kişi başkası adına tetikleyemez
create or replace function public.award_auto_badges(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  p profiles%rowtype; b record; k text; v text; ok boolean; n int; today date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if pg_trigger_depth() = 0 and (auth.uid() is null or (uid <> auth.uid() and not is_admin())) then return; end if;
  select * into p from profiles where id = uid;
  if not found then return; end if;
  for b in select id, auto_rule from badges where auto_rule is not null
           and id not in (select badge_id from user_badges where user_id = uid) loop
    ok := false;
    if b.auto_rule like 'date:%' then
      ok := to_char(today, 'MM-DD') = any(string_to_array(substr(b.auto_rule, 6), ','))
         or to_char(today, 'YYYY-MM-DD') = any(string_to_array(substr(b.auto_rule, 6), ','));
    elsif b.auto_rule like 'role=%' then ok := p.role = split_part(b.auto_rule, '=', 2);
    elsif b.auto_rule like 'team=%' then ok := coalesce(p.team = split_part(b.auto_rule, '=', 2), false);
    elsif b.auto_rule like 'social=%' then ok := coalesce(length(trim(p.social ->> split_part(b.auto_rule, '=', 2))), 0) > 1;
    elsif b.auto_rule like 'forum:%' then
      k := split_part(substr(b.auto_rule, 7), '>=', 1);
      select count(*) into n from topics t join forums f on f.id = t.forum_id
        left join forums pf on pf.id = f.parent_id
        where t.author_id = uid and (f.slug = k or pf.slug = k);
      ok := n >= split_part(b.auto_rule, '>=', 2)::int;
    else
      k := split_part(b.auto_rule, '>=', 1); v := split_part(b.auto_rule, '>=', 2);
      n := case k when 'posts' then p.post_count when 'topics' then p.topic_count when 'likes' then p.like_count
                  when 'followers' then p.follower_count when 'following' then p.following_count
                  when 'days' then extract(day from now() - p.created_at)::int else -1 end;
      ok := v ~ '^\d+$' and n >= v::int;
    end if;
    if ok then insert into user_badges (user_id, badge_id) values (uid, b.id) on conflict do nothing; end if;
  end loop;
end $$;
revoke execute on function public.award_auto_badges(uuid) from public, anon;
grant execute on function public.award_auto_badges(uuid) to authenticated;

-- 3) Mesaj ekleme: kilitli konu ve yönetim bölümü kontrolü her zaman; hız sınırı
create or replace function public.guard_post() returns trigger
language plpgsql security definer set search_path = public as $$
declare t record;
begin
  select tp.locked, f.staff_only into t
    from topics tp join forums f on f.id = tp.forum_id where tp.id = new.topic_id;
  if not found then raise exception 'Konu bulunamadı.'; end if;
  if is_mod() then return new; end if;
  if t.locked then raise exception 'Konu kilitli'; end if;
  if t.staff_only and not is_admin() then raise exception 'Bu bölümde yalnızca yönetim yazabilir.'; end if;
  if (select count(*) from posts where author_id = new.author_id and created_at > now() - interval '1 minute') >= 6 then
    raise exception 'Çok hızlı mesaj gönderiyorsun, biraz bekle (rate limit).';
  end if;
  return new;
end $$;
drop trigger if exists guard_post on public.posts;
create trigger guard_post before insert on public.posts for each row execute function public.guard_post();

-- Kilit kontrolü guard_post'a taşındı; aynı cevaba tekrar tekrar bildirim gitmez
create or replace function public.on_post_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare t record; is_first boolean;
begin
  select * into t from topics where id = new.topic_id;
  is_first := not exists (select 1 from posts where topic_id = new.topic_id and id <> new.id);
  if not is_first then
    update topics set reply_count = reply_count + 1, last_post_at = now(), last_poster_id = new.author_id
      where id = new.topic_id;
    if t.author_id <> new.author_id and not exists (select 1 from notifications where user_id = t.author_id
        and actor_id = new.author_id and topic_id = t.id and kind = 'reply' and not read) then
      insert into notifications (user_id, actor_id, topic_id, kind) values (t.author_id, new.author_id, t.id, 'reply');
    end if;
  end if;
  update forums set post_count = post_count + 1, last_topic_id = new.topic_id where id = t.forum_id;
  update profiles set post_count = post_count + 1 where id = new.author_id;
  perform award_auto_badges(new.author_id);
  return new;
end $$;

-- Konunun ilk mesajını yalnızca yönetim silebilir (konu silinirken zincirleme silme serbest)
create or replace function public.guard_post_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if pg_trigger_depth() > 1 or is_mod() then return old; end if;
  if old.id = (select min(id) from posts where topic_id = old.topic_id) then
    raise exception 'Konunun ilk mesajı silinemez; konuyu silmek için yönetime başvur.';
  end if;
  return old;
end $$;
drop trigger if exists guard_post_delete on public.posts;
create trigger guard_post_delete before delete on public.posts for each row execute function public.guard_post_delete();

-- Mesaj silinince sayaçlar geri alınır
create or replace function public.on_post_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles set post_count = greatest(post_count - 1, 0) where id = old.author_id;
  update forums set post_count = greatest(post_count - 1, 0)
    where id = (select forum_id from topics where id = old.topic_id);
  update topics set reply_count = greatest(reply_count - 1, 0) where id = old.topic_id;
  return null;
end $$;
drop trigger if exists post_del on public.posts;
create trigger post_del after delete on public.posts for each row execute function public.on_post_delete();

-- 4) Konu açma hız sınırı (dakikada 3)
create or replace function public.guard_topic_rate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() and (select count(*) from topics where author_id = new.author_id
      and created_at > now() - interval '1 minute') >= 3 then
    raise exception 'Çok hızlı konu açıyorsun, biraz bekle (rate limit).';
  end if;
  return new;
end $$;
drop trigger if exists guard_topic_rate on public.topics;
create trigger guard_topic_rate before insert on public.topics for each row execute function public.guard_topic_rate();

-- 5) Sohbet hız sınırı (dakikada 12)
create or replace function public.guard_chat_rate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_mod() and (select count(*) from chat_messages where author_id = new.author_id
      and created_at > now() - interval '1 minute') >= 12 then
    raise exception 'Çok hızlı yazıyorsun, biraz bekle (rate limit).';
  end if;
  return new;
end $$;
drop trigger if exists guard_chat_rate on public.chat_messages;
create trigger guard_chat_rate before insert on public.chat_messages for each row execute function public.guard_chat_rate();

-- 6) Kendi mesajını beğenmek yasak; bildirim bombası engeli
create or replace function public.guard_like() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from posts where id = new.post_id and author_id = new.user_id) then
    raise exception 'Kendi mesajını beğenemezsin.';
  end if;
  return new;
end $$;
drop trigger if exists guard_like on public.likes;
create trigger guard_like before insert on public.likes for each row execute function public.guard_like();

create or replace function public.on_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record; d int; r record;
begin
  if tg_op = 'INSERT' then d := 1; r := new; else d := -1; r := old; end if;
  select * into p from posts where id = r.post_id;
  if p is null then return null; end if;
  update posts set like_count = greatest(like_count + d, 0) where id = p.id;
  update profiles set like_count = greatest(like_count + d, 0) where id = p.author_id;
  update topics set like_count = greatest(like_count + d, 0) where id = p.topic_id;
  if d = 1 and p.author_id <> r.user_id then
    if not exists (select 1 from notifications where user_id = p.author_id and actor_id = r.user_id
        and topic_id = p.topic_id and kind = 'like' and created_at > now() - interval '1 day') then
      insert into notifications (user_id, actor_id, topic_id, kind) values (p.author_id, r.user_id, p.topic_id, 'like');
    end if;
    perform award_auto_badges(p.author_id);
  end if;
  return null;
end $$;

create or replace function public.on_follow() returns trigger
language plpgsql security definer set search_path = public as $$
declare d int; r record;
begin
  if tg_op = 'INSERT' then d := 1; r := new; else d := -1; r := old; end if;
  update profiles set following_count = greatest(following_count + d, 0) where id = r.follower_id;
  update profiles set follower_count = greatest(follower_count + d, 0) where id = r.following_id;
  if d = 1 then
    perform award_auto_badges(r.follower_id);
    perform award_auto_badges(r.following_id);
    if not exists (select 1 from notifications where user_id = r.following_id and actor_id = r.follower_id
        and kind = 'follow' and created_at > now() - interval '1 day') then
      insert into notifications (user_id, actor_id, kind) values (r.following_id, r.follower_id, 'follow');
    end if;
  end if;
  return null;
end $$;

-- 7) Bölüm ve kategori yönetimi yalnızca yöneticide
drop policy if exists "mod_forum" on public.forums;
drop policy if exists "admin_forum" on public.forums;
create policy "admin_forum" on public.forums for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "mod_cat" on public.categories;
drop policy if exists "admin_cat" on public.categories;
create policy "admin_cat" on public.categories for all using (public.is_admin()) with check (public.is_admin());

-- 8) Moderatör yalnızca normal üyelerin profilini düzenleyebilir
drop policy if exists "own_update" on public.profiles;
create policy "own_update" on public.profiles for update
  using (id = auth.uid() or public.is_admin() or (public.is_mod() and role = 'member'));

-- 9) Bildirimde yalnızca "okundu" alanı değiştirilebilir
revoke update on public.notifications from anon, authenticated;
grant update (read) on public.notifications to authenticated;

select 'tamam' as sonuc;
