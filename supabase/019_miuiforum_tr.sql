-- 019: Forum adresi miuiforum.tr oldu. Yeni adres izin listesine eklendi; eski github.io
-- adresi eski konulardaki bağlantılar bozulmasın diye listede kalır.

create or replace function public.allowed_host(h text) returns boolean
language sql immutable as $$
  select exists (
    select 1 from unnest(array['miuiforum.tr','miuitrforum.github.io','fmkos.github.io','miuitr.info','mi.com','xiaomi.com','xiaomi.cn',
      'miui.com','redmi.com','poco.net','po.co','android.com','google.com','zhqihvzixdkvnhpcfgtb.supabase.co']) d
    where h = d or h like '%.' || d
  )
$$;
