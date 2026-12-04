-- ROM (dosya / indirme bağlantısı) paylaşımı yalnızca yöneticilere açık.
-- Üyeler ROM'lar hakkında konu açabilir ama konuya ROM bilgisi ekleyemez.
create or replace function public.sanitize_topic() returns trigger
language plpgsql as $$
begin
  if pg_trigger_depth() > 1 or current_setting('app.sys', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.views := 0; new.reply_count := 0; new.like_count := 0;
    new.created_at := now(); new.last_post_at := now(); new.last_poster_id := new.author_id;
    if not public.is_mod() then new.pinned := false; new.locked := false; end if;
    if not public.is_admin() then new.rom := null; end if;
  else
    if not public.is_mod() then new.pinned := old.pinned; new.locked := old.locked; new.forum_id := old.forum_id; end if;
    if not public.is_admin() then new.rom := old.rom; end if;
    new.views := old.views; new.reply_count := old.reply_count; new.like_count := old.like_count;
    new.author_id := old.author_id; new.created_at := old.created_at;
    new.last_post_at := old.last_post_at; new.last_poster_id := old.last_poster_id;
  end if;
  return new;
end $$;

select 'tamam' as sonuc;
