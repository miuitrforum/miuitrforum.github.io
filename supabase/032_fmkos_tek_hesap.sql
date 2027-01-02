-- 032: FMKOS paneli ile tek hesap (2027-01-02)
-- Panel (Apps Script + Google tablo) Prime bilgisinin TEK kaynağıdır. Forum tarafı yalnızca hesabı tutar.
-- Forumda aynı e-postalı hesap varsa YENİ HESAP AÇILMAZ, mevcut hesaba bağlanır (kullanıcı adı, şifre dokunulmaz).
-- IMEI, ödeme, cihaz bilgisi buraya GELMEZ.
-- Panelin çağırdığı işlevler yalnızca panel anahtarıyla çalışır (anahtarın kendisi burada saklanmaz, SHA-256 özeti saklanır).
begin;

-- ---------- Yedek (değişiklikten önceki hâl; dışarıya kapalı) ----------
-- Geri dönüş: select * from public.yedek_0102_rozet / yedek_0102_profil / yedek_0102_hesap
create table if not exists public.yedek_0102_hesap as select id, email, created_at, email_confirmed_at from auth.users;
create table if not exists public.yedek_0102_profil as select id, username, role from public.profiles;
create table if not exists public.yedek_0102_rozet as select user_id, badge_id, granted_at from public.user_badges;
alter table public.yedek_0102_hesap enable row level security;
alter table public.yedek_0102_profil enable row level security;
alter table public.yedek_0102_rozet enable row level security;
revoke all on public.yedek_0102_hesap, public.yedek_0102_profil, public.yedek_0102_rozet from anon, authenticated;

-- ---------- Tablolar (dışarıya kapalı) ----------
create table if not exists public.fmkos_uye (
  user_id uuid primary key references auth.users(id) on delete cascade,
  prime boolean not null default false,
  bizden boolean not null default false,          -- hesap panel taşımasıyla açıldı (önceden forum hesabı yoktu)
  sifre_bekliyor boolean not null default false,  -- bilinmeyen geçici şifre; ilk panel girişinde gerçek şifre yazılır
  ad_degisti boolean not null default false,      -- otomatik kullanıcı adı bir kez değiştirildi
  guncel timestamptz not null default now()
);
alter table public.fmkos_uye enable row level security;
drop policy if exists "fmkos_uye_kendi" on public.fmkos_uye;
create policy "fmkos_uye_kendi" on public.fmkos_uye for select using (user_id = auth.uid());

-- Prime nedeniyle verilen rozetler: Prime bitince YALNIZ bunlar geri alınır (üyenin kendi kazandığı rozete dokunulmaz)
create table if not exists public.fmkos_rozet_verilen (
  user_id uuid not null references auth.users(id) on delete cascade,
  badge_id text not null references public.badges(id) on delete cascade,
  primary key (user_id, badge_id)
);
alter table public.fmkos_rozet_verilen enable row level security;

create table if not exists public.fmkos_anahtar (
  id int primary key default 1 check (id = 1),
  ozet text not null check (ozet ~ '^[0-9a-f]{64}$'),
  kuruldu timestamptz not null default now()
);
alter table public.fmkos_anahtar enable row level security;

-- ---------- Yardımcılar ----------
create or replace function public.fmkos_anahtar_dogru(p text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select char_length(coalesce(p, '')) >= 48
     and exists (select 1 from public.fmkos_anahtar a
                 where a.ozet = encode(extensions.digest(p, 'sha256'), 'hex'))
$$;

-- Tek seferlik kurulum: tablo boşken panel kendi ürettiği anahtarın özetini yazar. Doluysa hiçbir şey yapmaz.
-- Panel kurulumdan hemen sonra fmkos_anahtar_dene ile kendi anahtarını doğrular; tutmazsa kurulum başarısız sayılır.
create or replace function public.fmkos_anahtar_kur(p_ozet text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_ozet !~ '^[0-9a-f]{64}$' then return false; end if;
  if exists (select 1 from public.fmkos_anahtar) then return false; end if;
  insert into public.fmkos_anahtar (id, ozet) values (1, p_ozet) on conflict (id) do nothing;
  return found;
end $$;

create or replace function public.fmkos_anahtar_dene(p_anahtar text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.fmkos_anahtar_dogru(p_anahtar)
$$;

create or replace function public.fmkos_eposta(p text) returns text
language plpgsql immutable as $$
declare e text := lower(btrim(coalesce(p, '')));
begin
  if char_length(e) > 254 or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Geçersiz e-posta.'; end if;
  return e;
end $$;

-- Addan otomatik kullanıcı adı (B seçeneği): "Ahmet Yılmaz" -> ahmet.yilmaz, doluysa ahmet.yilmaz2 ...
create or replace function public.fmkos_kullanici_adi(p_ad text, p_email text) returns text
language plpgsql stable security definer set search_path = public as $$
declare b text; u text; i int := 1;
begin
  b := lower(translate(coalesce(p_ad, ''), 'ÇĞİIÖŞÜçğıöşüÂâÎîÛû', 'CGIIOSUcgiosuAaIiUu'));
  b := btrim(regexp_replace(b, '[^a-z0-9]+', '.', 'g'), '.');
  if char_length(b) < 3 then
    b := lower(split_part(coalesce(p_email, ''), '@', 1));
    b := btrim(regexp_replace(b, '[^a-z0-9_.-]+', '.', 'g'), '.');
  end if;
  b := btrim(left(b, 20), '.');
  if char_length(b) < 3 then b := 'fmkos.uye'; end if;
  u := b;
  while exists (select 1 from public.profiles p where lower(p.username) = lower(u)) loop
    i := i + 1;
    u := b || i::text;
  end loop;
  return u;
end $$;

-- ---------- Panelin çağırdığı işlevler ----------
-- Hesabı bağlar; yoksa onaylı, şifresi bilinmeyen bir hesap açar (mail gitmez). Tekrar çağrılması zararsızdır.
create or replace function public.fmkos_hesap_bagla(p_anahtar text, p_email text, p_ad text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare e text; uid uuid; yeni boolean := false; un text; ad text := nullif(btrim(left(coalesce(p_ad, ''), 80)), '');
begin
  if not public.fmkos_anahtar_dogru(p_anahtar) then raise exception 'Yetkisiz.'; end if;
  e := public.fmkos_eposta(p_email);
  select u.id into uid from auth.users u where lower(u.email) = e order by u.created_at limit 1;
  if uid is null then
    uid := gen_random_uuid();
    un := public.fmkos_kullanici_adi(ad, e);
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', e,
      extensions.crypt(encode(extensions.gen_random_bytes(32), 'hex'), extensions.gen_salt('bf', 10)), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_strip_nulls(jsonb_build_object('username', un, 'full_name', case when char_length(ad) >= 2 then ad end)),
      now(), now(), '', '', '', '', '', '', '', '');
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (uid::text, uid,
      jsonb_build_object('sub', uid::text, 'email', e, 'username', un, 'email_verified', true, 'phone_verified', false),
      'email', null, now(), now());
    yeni := true;
  end if;
  insert into public.fmkos_uye (user_id, bizden, sifre_bekliyor) values (uid, yeni, yeni)
    on conflict (user_id) do nothing;
  return jsonb_build_object('id', uid, 'yeni', yeni,
    'username', (select p.username from public.profiles p where p.id = uid),
    'sifre_bekliyor', (select f.sifre_bekliyor from public.fmkos_uye f where f.user_id = uid));
end $$;

-- Şifre yazma. p_zorla=false: yalnız panel taşımasıyla açılmış, şifresi henüz yazılmamış hesaba yazar
-- (mevcut forum hesabının şifresine dokunmaz). p_zorla=true: müşteri e-posta koduyla girip panelde yeni şifre belirledi.
create or replace function public.fmkos_sifre_yaz(p_anahtar text, p_email text, p_sifre text, p_zorla boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare e text; uid uuid;
begin
  if not public.fmkos_anahtar_dogru(p_anahtar) then raise exception 'Yetkisiz.'; end if;
  e := public.fmkos_eposta(p_email);
  if char_length(coalesce(p_sifre, '')) not between 8 and 72 then raise exception 'Şifre 8 ile 72 karakter arasında olmalı.'; end if;
  select u.id into uid from auth.users u join public.fmkos_uye f on f.user_id = u.id
   where lower(u.email) = e and (f.sifre_bekliyor or coalesce(p_zorla, false))
   order by u.created_at limit 1;
  if uid is null then return false; end if;
  update auth.users set encrypted_password = extensions.crypt(p_sifre, extensions.gen_salt('bf', 10)), updated_at = now()
   where id = uid;
  update public.fmkos_uye set sifre_bekliyor = false, guncel = now() where user_id = uid;
  return true;
end $$;

-- Prime işareti + beş rozet. Prime bitince yalnız bizim verdiğimiz rozetler düşer.
create or replace function public.fmkos_prime_yaz(p_anahtar text, p_email text, p_prime boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e text; uid uuid; rozetler text[] := array['vip', 'telegram', 'destekci', 'miuitr-ailesi', 'yilbasi'];
begin
  if not public.fmkos_anahtar_dogru(p_anahtar) then raise exception 'Yetkisiz.'; end if;
  e := public.fmkos_eposta(p_email);
  select u.id into uid from auth.users u where lower(u.email) = e order by u.created_at limit 1;
  if uid is null then return jsonb_build_object('bulundu', false); end if;
  insert into public.fmkos_uye (user_id, prime) values (uid, coalesce(p_prime, false))
    on conflict (user_id) do update set prime = excluded.prime, guncel = now();
  if coalesce(p_prime, false) then
    insert into public.fmkos_rozet_verilen (user_id, badge_id)
      select uid, r from unnest(rozetler) r
       where exists (select 1 from public.badges b where b.id = r)
         and not exists (select 1 from public.user_badges ub where ub.user_id = uid and ub.badge_id = r)
      on conflict do nothing;
    insert into public.user_badges (user_id, badge_id)
      select uid, r from unnest(rozetler) r where exists (select 1 from public.badges b where b.id = r)
      on conflict do nothing;
  else
    delete from public.user_badges ub using public.fmkos_rozet_verilen v
     where v.user_id = uid and ub.user_id = uid and ub.badge_id = v.badge_id;
    delete from public.fmkos_rozet_verilen where user_id = uid;
  end if;
  return jsonb_build_object('bulundu', true, 'prime', coalesce(p_prime, false),
    'rozet', (select count(*) from public.user_badges ub where ub.user_id = uid and ub.badge_id = any(rozetler)));
end $$;

-- Üyenin kendisi: otomatik verilen kullanıcı adını BİR KEZ değiştirir
create or replace function public.fmkos_ad_degistir(p_yeni text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); u text := btrim(coalesce(p_yeni, ''));
begin
  if uid is null then raise exception 'Önce giriş yapın.'; end if;
  if not exists (select 1 from public.fmkos_uye f where f.user_id = uid and f.bizden and not f.ad_degisti) then
    raise exception 'Kullanıcı adı yalnızca bir kez değiştirilebilir.';
  end if;
  if u !~ '^[A-Za-z0-9_.-]{3,24}$' then
    raise exception 'Kullanıcı adı 3-24 karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanılabilir.';
  end if;
  if exists (select 1 from public.profiles p where lower(p.username) = lower(u) and p.id <> uid) then
    raise exception 'Bu kullanıcı adı alınmış.';
  end if;
  perform set_config('app.sys', '1', true);
  update public.profiles set username = u where id = uid;
  update public.fmkos_uye set ad_degisti = true, guncel = now() where user_id = uid;
  return u;
end $$;

-- ---------- Yetkiler ----------
revoke all on function public.fmkos_anahtar_dogru(text) from public, anon, authenticated;
revoke all on function public.fmkos_kullanici_adi(text, text) from public, anon, authenticated;
revoke all on function public.fmkos_eposta(text) from public, anon, authenticated;
revoke all on function public.fmkos_anahtar_kur(text) from public;
revoke all on function public.fmkos_anahtar_dene(text) from public;
revoke all on function public.fmkos_hesap_bagla(text, text, text) from public;
revoke all on function public.fmkos_sifre_yaz(text, text, text, boolean) from public;
revoke all on function public.fmkos_prime_yaz(text, text, boolean) from public;
revoke all on function public.fmkos_ad_degistir(text) from public, anon;
-- Panel (Apps Script) herkese açık anahtarla çağırır; asıl koruma panel anahtarıdır.
grant execute on function public.fmkos_anahtar_kur(text) to anon;
grant execute on function public.fmkos_anahtar_dene(text) to anon;
grant execute on function public.fmkos_hesap_bagla(text, text, text) to anon;
grant execute on function public.fmkos_sifre_yaz(text, text, text, boolean) to anon;
grant execute on function public.fmkos_prime_yaz(text, text, boolean) to anon;
grant execute on function public.fmkos_ad_degistir(text) to authenticated;
revoke all on public.fmkos_rozet_verilen, public.fmkos_anahtar from anon, authenticated;
revoke all on public.fmkos_uye from anon, authenticated;
grant select on public.fmkos_uye to authenticated;

commit;
