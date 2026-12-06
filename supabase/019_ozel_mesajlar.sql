-- 019: Üyeler arası özel mesajlar (anlık, Realtime ile)
create table if not exists public.direct_messages (
  id bigserial primary key,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
create index if not exists dm_recipient_idx on public.direct_messages (recipient_id, created_at desc);
create index if not exists dm_sender_idx on public.direct_messages (sender_id, created_at desc);

alter table public.direct_messages enable row level security;
drop policy if exists dm_read on public.direct_messages;
create policy dm_read on public.direct_messages for select to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists dm_ins on public.direct_messages;
create policy dm_ins on public.direct_messages for insert to authenticated
  with check (sender_id = auth.uid());

-- Gönderim kuralları: hız sınırı, yok sayılma, alan koruması
create or replace function public.guard_dm() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from direct_messages where sender_id = new.sender_id
      and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Çok hızlı mesaj gönderiyorsun, biraz bekle.';
  end if;
  if exists (select 1 from ignores where user_id = new.recipient_id and ignored_id = new.sender_id) then
    raise exception 'Bu üye sana mesaj gönderilmesini engelledi.';
  end if;
  new.created_at := now();
  new.read_at := null;
  return new;
end $$;
drop trigger if exists guard_dm on public.direct_messages;
create trigger guard_dm before insert on public.direct_messages for each row execute function public.guard_dm();

-- Okundu işareti yalnızca alıcı tarafından, yalnızca bu fonksiyonla
create or replace function public.mark_dm_read(other uuid) returns void
language sql security definer set search_path = public as $$
  update direct_messages set read_at = now()
  where recipient_id = auth.uid() and sender_id = other and read_at is null;
$$;
revoke execute on function public.mark_dm_read(uuid) from public, anon;
grant execute on function public.mark_dm_read(uuid) to authenticated;

grant select, insert on public.direct_messages to authenticated;
grant usage on sequence public.direct_messages_id_seq to authenticated;

-- Anlık iletim
do $$ begin
  alter publication supabase_realtime add table public.direct_messages;
exception when duplicate_object then null; end $$;

select 'direct_messages hazır' as sonuc;
