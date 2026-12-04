-- 014: Yalnızca resmi bağlantılar. Üyeler resmi üretici siteleri ve forumun kendi
-- sayfaları dışında hiçbir siteye bağlantı/alan adı paylaşamaz. Yöneticiler muaftır.

create or replace function public.allowed_host(h text) returns boolean
language sql immutable as $$
  select exists (
    select 1 from unnest(array[
      'miuitrforum.github.io','fmkos.github.io','miuitr.info',
      'mi.com','xiaomi.com','xiaomi.cn','miui.com','redmi.com','poco.net','po.co',
      'android.com','google.com','zhqihvzixdkvnhpcfgtb.supabase.co'
    ]) d
    where h = d or h like '%.' || d
  )
$$;

-- Metindeki ilk izinsiz alan adını döndürür (yoksa null)
create or replace function public.bad_link(txt text) returns text
language plpgsql immutable as $$
declare h text;
begin
  if txt is null or txt = '' then return null; end if;
  for h in
    select rtrim(lower(m[1]), '.') from regexp_matches(txt, '(?:https?://|www\.)([a-z0-9.-]+)', 'gi') m
    union all
    select rtrim(lower(m[1]), '.') from regexp_matches(txt,
      '(?<![[:alnum:]_@./-])((?:[a-z0-9-]+\.)+(?:com|net|org|io|info|xyz|me|co|tr|ru|app|dev|site|cc|to|ly|gl|link|online|store|top|club|pro|biz|tk|ml|ga|cf|gq|eu|de|uk|us|in|cn|fun|space|website|live|tv|ws|su|pw))(?![[:alnum:]_-])', 'gi') m
  loop
    if h <> '' and not public.allowed_host(h) then return h; end if;
  end loop;
  return null;
end $$;

-- Tetik: argümanlar denetlenecek sütun adlarıdır
create or replace function public.guard_links() returns trigger
language plpgsql security definer set search_path = public as $$
declare c text; v text; bad text;
begin
  if pg_trigger_depth() > 1 or current_setting('app.sys', true) = '1' or public.is_admin() then return new; end if;
  foreach c in array TG_ARGV loop
    v := to_jsonb(new) ->> c;
    bad := public.bad_link(v);
    if bad is not null then
      raise exception 'Yalnızca resmi sitelere (mi.com, xiaomi.com, miui.com vb.) bağlantı verilebilir. İzin verilmeyen adres: %', bad;
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists guard_links on public.posts;
create trigger guard_links before insert or update on public.posts for each row execute function public.guard_links('body');
drop trigger if exists guard_links on public.topics;
create trigger guard_links before insert or update on public.topics for each row execute function public.guard_links('title');
drop trigger if exists guard_links on public.profile_posts;
create trigger guard_links before insert or update on public.profile_posts for each row execute function public.guard_links('body');
drop trigger if exists guard_links on public.chat_messages;
create trigger guard_links before insert or update on public.chat_messages for each row execute function public.guard_links('body');
drop trigger if exists guard_links on public.profiles;
create trigger guard_links before insert or update on public.profiles for each row execute function public.guard_links('bio', 'website', 'title', 'location', 'signature');

select public.bad_link('bak https://kanaos.com ve mi.com') as test1,
       public.bad_link('https://c.mi.com/tr ve fmkos.github.io') as test2,
       public.bad_link('mail@gmail.com sürüm V14.0.3.0 boot.img') as test3;
