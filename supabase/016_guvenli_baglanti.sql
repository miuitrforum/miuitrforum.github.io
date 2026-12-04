-- 016: Bağlantı kuralı yumuşatıldı. Güvenli (https://) bağlantılar serbest; yalnızca
-- ROM/dosya dağıtım siteleri, korsan/mod APK siteleri, torrent, link kısaltıcılar,
-- güvensiz http:// bağlantılar ve doğrudan dosya bağlantıları engellenir. Yöneticiler muaftır.

create or replace function public.blocked_host(h text) returns boolean
language sql immutable as $$
  select exists (
    select 1 from unnest(array[
      -- dosya / ROM dağıtım
      'mega.nz','mega.io','mediafire.com','androidfilehost.com','sourceforge.net','pixeldrain.com','gofile.io','4shared.com',
      'uptobox.com','zippyshare.com','dropbox.com','wetransfer.com','we.tl','anonfiles.com','krakenfiles.com','sendspace.com',
      'userscloud.com','file.io','terabox.com','1fichier.com','rapidgator.net','nitroflare.com','uploadhaven.com','workupload.com',
      'drive.google.com','docs.google.com','onedrive.live.com','1drv.ms','yadi.sk','disk.yandex.com','disk.yandex.ru',
      -- korsan / mod APK
      'an1.com','happymod.com','apkmody.io','apkmody.com','rexdl.com','revdl.com','5play.ru','5play.app','getmodsapk.com',
      'liteapks.com','modyolo.com','apkdone.com','apkmb.com','moddroid.com','platinmods.com','blackmod.net','androeed.ru',
      'crackingpatching.com','apkpure.com','apkcombo.com','aptoide.com','uptodown.com','apkmirror.com',
      -- torrent
      'thepiratebay.org','1337x.to','rutracker.org','rarbg.to','torrentz2.eu','yts.mx','limetorrents.lol','nyaa.si',
      -- kısaltıcı / yönlendirme
      'bit.ly','tinyurl.com','cutt.ly','shorturl.at','rb.gy','is.gd','adf.ly','ouo.io','shrinkme.io','t.ly','tiny.cc',
      'goo.gl','ow.ly','s.id','v.gd','linktr.ee','exe.io','shorte.st','bc.vc','lnkd.in','t.me'
    ]) d
    where h = d or h like '%.' || d
  )
$$;

create or replace function public.allowed_host(h text) returns boolean
language sql immutable as $$
  select exists (
    select 1 from unnest(array['miuitrforum.github.io','fmkos.github.io','miuitr.info','mi.com','xiaomi.com','xiaomi.cn',
      'miui.com','redmi.com','poco.net','po.co','android.com','google.com','zhqihvzixdkvnhpcfgtb.supabase.co']) d
    where h = d or h like '%.' || d
  )
$$;

-- Sorun varsa anlaşılır Türkçe açıklama döndürür, yoksa null
create or replace function public.link_problem(txt text) returns text
language plpgsql immutable as $$
declare r text[]; h text; full_url text;
begin
  if txt is null or txt = '' then return null; end if;
  if txt ~* 'http://' then
    return 'Güvenlik nedeniyle yalnızca "https://" ile başlayan güvenli bağlantılar paylaşılabilir. "http://" ile başlayan bağlantıyı kaldır.';
  end if;
  for r in select regexp_matches(txt, '((?:https://|www\.)([a-z0-9.-]+)[^\s)<>"\]]*)', 'gi') loop
    full_url := r[1]; h := rtrim(lower(r[2]), '.');
    if public.allowed_host(h) then continue; end if;
    if public.blocked_host(h) then
      return format('"%s" adresi forumda engelli. Dosya/ROM paylaşım siteleri, korsan veya mod APK siteleri, torrent ve kısaltılmış bağlantılar paylaşılamaz.', h);
    end if;
    if full_url ~* '\.(apk|apks|xapk|exe|msi|bat|cmd|scr|jar|zip|rar|7z|tgz|tar|gz|img|iso|bin)(\?|#|$)' then
      return 'Doğrudan dosya indirme bağlantısı (.apk, .exe, .zip, .img vb.) paylaşılamaz. Dosyalar yalnızca forum yönetimi tarafından paylaşılır.';
    end if;
  end loop;
  for r in select regexp_matches(txt, '(?<![[:alnum:]_@./-])((?:[a-z0-9-]+\.)+[a-z]{2,})(?![[:alnum:]_-])', 'gi') loop
    h := rtrim(lower(r[1]), '.');
    if public.blocked_host(h) then
      return format('"%s" adresi forumda engelli. Dosya/ROM paylaşım siteleri, korsan veya mod APK siteleri, torrent ve kısaltılmış bağlantılar paylaşılamaz.', h);
    end if;
  end loop;
  return null;
end $$;

create or replace function public.guard_links() returns trigger
language plpgsql security definer set search_path = public as $$
declare c text; msg text;
begin
  if pg_trigger_depth() > 1 or current_setting('app.sys', true) = '1' or public.is_admin() then return new; end if;
  foreach c in array TG_ARGV loop
    msg := public.link_problem(to_jsonb(new) ->> c);
    if msg is not null then raise exception '%', msg; end if;
  end loop;
  return new;
end $$;

drop function if exists public.bad_link(text);

select public.link_problem('imzam: https://fmkos.github.io ve https://www.gsmarena.com/xiaomi') as serbest,
       public.link_problem('indir https://mega.nz/file/abc') as engelli,
       public.link_problem('http://site.com') as http,
       public.link_problem('https://site.com/rom.zip') as dosya;
