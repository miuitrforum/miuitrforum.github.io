-- Kayıtta ad soyad alınır; yalnızca sahibi ve yönetici görür (profile_private kuralları geçerlidir).
begin;
alter table public.profile_private add column if not exists full_name text
  check (full_name is null or char_length(full_name) between 2 and 80);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare ad text := nullif(btrim(left(new.raw_user_meta_data->>'full_name', 80)), '');
begin
  insert into profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', 'uye' || substr(new.id::text, 1, 8)));
  if char_length(ad) >= 2 then
    insert into profile_private (id, full_name) values (new.id, ad) on conflict (id) do update set full_name = excluded.full_name;
  end if;
  return new;
end $$;
commit;
