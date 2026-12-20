alter table public.doctors
  add column if not exists photo_url text;

alter table public.doctors
  drop constraint if exists doctors_photo_url_owner_path_check;
alter table public.doctors
  add constraint doctors_photo_url_owner_path_check
  check (photo_url is null or photo_url like (id::text || '/%'));

create table if not exists public.chat_public_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  public_key text not null check (public_key ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.chat_public_keys enable row level security;

grant select, insert, update on public.chat_public_keys to authenticated;

drop policy if exists "Authenticated users read chat public keys"
  on public.chat_public_keys;
create policy "Authenticated users read chat public keys"
on public.chat_public_keys for select to authenticated
using (true);

drop policy if exists "Users manage their own chat public key"
  on public.chat_public_keys;
create policy "Users manage their own chat public key"
on public.chat_public_keys for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke update on public.doctors from authenticated;
grant update (photo_url) on public.doctors to authenticated;

drop policy if exists "Doctors update their own profile photo"
  on public.doctors;
create policy "Doctors update their own profile photo"
on public.doctors for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "Users read active doctor photos" on storage.objects;
create policy "Users read active doctor photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'profile-photos'
  and exists (
    select 1
    from public.doctors d
    where d.id::text = (storage.foldername(name))[1]
      and d.active
  )
);

alter table public.messages
  drop constraint if exists messages_text_check;
alter table public.messages
  add constraint messages_text_size_check
  check (char_length(text) between 1 and 45000) not valid;

update public.conversations
set last_message = 'Encrypted message'
where last_message is not null;

alter table public.conversations
  drop constraint if exists conversations_last_message_encrypted_check;
alter table public.conversations
  add constraint conversations_last_message_encrypted_check
  check (last_message is null or last_message = 'Encrypted message') not valid;

create or replace function public.guard_message_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id
    or new.conversation_id <> old.conversation_id
    or new.sender <> old.sender
    or new.sender_id <> old.sender_id
    or new.receiver_id <> old.receiver_id
    or new.created_at <> old.created_at then
    raise exception 'Message participants and conversation cannot be changed';
  end if;

  if auth.uid() = old.sender_id then
    if new.read <> old.read or new.read_at is distinct from old.read_at then
      raise exception 'Senders cannot change message read status';
    end if;
    if new.text is distinct from old.text
      and new.text !~ '^e2ee:v1:[a-f0-9]{64}:[a-f0-9]{48}:[a-f0-9]+$' then
      raise exception 'Messages must remain end-to-end encrypted';
    end if;
  elsif auth.uid() = old.receiver_id then
    if new.text <> old.text
      or new.edited <> old.edited
      or new.edited_at is distinct from old.edited_at
      or new.deleted <> old.deleted then
      raise exception 'Recipients can only mark messages as read';
    end if;
  else
    raise exception 'Not authorized to update this message';
  end if;
  return new;
end;
$$;

drop policy if exists "Participants send messages as themselves"
  on public.messages;
create policy "Participants send messages as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and text ~ '^e2ee:v1:[a-f0-9]{64}:[a-f0-9]{48}:[a-f0-9]+$'
  and char_length(text) between 1 and 45000
  and exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and (
        (
          sender = 'user'
          and c.user_id = (select auth.uid())
          and receiver_id = c.doctor_id
        )
        or (
          sender = 'doctor'
          and c.doctor_id = (select auth.uid())
          and receiver_id = c.user_id
          and (select public.is_active_doctor())
        )
      )
  )
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_public_keys'
  ) then
    alter publication supabase_realtime add table public.chat_public_keys;
  end if;
end;
$$;
