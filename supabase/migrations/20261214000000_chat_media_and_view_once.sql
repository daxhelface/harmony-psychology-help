alter table public.messages
  add column if not exists message_type text not null default 'text',
  add column if not exists attachment_path text,
  add column if not exists view_once boolean not null default false,
  add column if not exists viewed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'messages_message_type_check'
      and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages
      add constraint messages_message_type_check
      check (message_type in ('text', 'image', 'audio'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'messages_attachment_check'
      and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages
      add constraint messages_attachment_check
      check (
        (message_type = 'text' and attachment_path is null)
        or (message_type in ('image', 'audio') and attachment_path is not null)
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'messages_viewed_once_check'
      and conrelid = 'public.messages'::regclass
  ) then
    alter table public.messages
      add constraint messages_viewed_once_check
      check (viewed_at is null or view_once);
  end if;
end;
$$;

create table if not exists public.view_once_payloads (
  message_id uuid primary key references public.messages (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 5000)
);

alter table public.view_once_payloads enable row level security;
revoke all on table public.view_once_payloads from public, anon, authenticated;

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
    or new.created_at <> old.created_at
    or new.message_type <> old.message_type
    or new.attachment_path is distinct from old.attachment_path
    or new.view_once <> old.view_once then
    raise exception 'Message participants and content type cannot be changed';
  end if;

  if current_user = 'postgres'
    and old.view_once
    and old.viewed_at is null
    and new.viewed_at is not null
    and new.deleted
    and new.text = '[Viewed once]'
    and new.read is not distinct from old.read
    and new.read_at is not distinct from old.read_at
    and new.edited is not distinct from old.edited
    and new.edited_at is not distinct from old.edited_at then
    return new;
  end if;

  if new.viewed_at is distinct from old.viewed_at then
    raise exception 'Only a view-once recipient can consume a message';
  end if;

  if auth.uid() = old.sender_id then
    if new.read <> old.read or new.read_at is distinct from old.read_at then
      raise exception 'Senders cannot change message read status';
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

drop policy if exists "Participants send messages as themselves" on public.messages;
create or replace function public.user_owns_chat_attachment(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select auth.uid() is not null
    and split_part(p_path, '/', 1) = auth.uid()::text
    and exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'chat-attachments'
        and o.name = p_path
    );
$$;
revoke all on function public.user_owns_chat_attachment(text) from public, anon;
grant execute on function public.user_owns_chat_attachment(text) to authenticated;

create policy "Participants send messages as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and not view_once
  and char_length(text) between 1 and 5000
  and (
    (message_type = 'text' and attachment_path is null)
    or (
      message_type in ('image', 'audio')
      and attachment_path is not null
      and (storage.foldername(attachment_path))[1] = (select auth.uid())::text
      and public.user_owns_chat_attachment(attachment_path)
    )
  )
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

create or replace function public.send_view_once_message(
  p_conversation_id text,
  p_receiver_id uuid,
  p_message_type text,
  p_text text,
  p_attachment_path text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  conversation_row public.conversations%rowtype;
  sender_type text;
  message_id uuid;
  message_placeholder text;
begin
  if auth.uid() is null then
    raise exception 'Sign in before sending a view-once message'
      using errcode = '28000';
  end if;

  select c.* into conversation_row
  from public.conversations c
  where c.id = p_conversation_id
  for update;
  if not found then
    raise exception 'Conversation not found';
  end if;

  if p_message_type not in ('text', 'image', 'audio') then
    raise exception 'Unsupported view-once message type';
  end if;
  if p_message_type = 'text' then
    if p_text is null or char_length(btrim(p_text)) not between 1 and 5000
      or p_attachment_path is not null then
      raise exception 'View-once text must contain 1 to 5000 characters';
    end if;
  else
    if p_text is not null
      or p_attachment_path is null
      or split_part(p_attachment_path, '/', 1) <> auth.uid()::text
      or not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'chat-attachments'
          and o.name = p_attachment_path
      ) then
      raise exception 'View-once media upload is missing or invalid';
    end if;
  end if;

  if conversation_row.user_id = auth.uid()
    and conversation_row.doctor_id = p_receiver_id then
    sender_type := 'user';
  elsif conversation_row.doctor_id = auth.uid()
    and conversation_row.user_id = p_receiver_id
    and public.is_active_doctor() then
    sender_type := 'doctor';
  else
    raise exception 'You cannot send a message to this conversation'
      using errcode = '42501';
  end if;

  message_placeholder := case p_message_type
    when 'image' then '[View-once image]'
    when 'audio' then '[View-once voice note]'
    else '[View-once message]'
  end;

  insert into public.messages (
    conversation_id, sender, sender_id, receiver_id, text,
    message_type, attachment_path, view_once
  )
  values (
    p_conversation_id, sender_type, auth.uid(), p_receiver_id,
    message_placeholder, p_message_type, p_attachment_path, true
  )
  returning id into message_id;

  if p_message_type = 'text' then
    insert into public.view_once_payloads (message_id, content)
    values (message_id, p_text);
  end if;

  update public.conversations
  set updated_at = clock_timestamp()
  where id = p_conversation_id;

  return message_id;
end;
$$;

create or replace function public.consume_view_once_message(p_message_id uuid)
returns table (
  message_type text,
  content text,
  attachment_path text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  message_row public.messages%rowtype;
  message_content text;
begin
  if auth.uid() is null then
    raise exception 'Sign in before opening a view-once message'
      using errcode = '28000';
  end if;

  select m.* into message_row
  from public.messages m
  where m.id = p_message_id
  for update;
  if not found
    or message_row.receiver_id <> auth.uid()
    or not message_row.view_once
    or message_row.viewed_at is not null
    or message_row.deleted then
    raise exception 'This view-once message is unavailable';
  end if;

  if message_row.message_type = 'text' then
    select p.content into message_content
    from public.view_once_payloads p
    where p.message_id = p_message_id;
    if not found then
      raise exception 'View-once message content is unavailable';
    end if;
    delete from public.view_once_payloads p
    where p.message_id = p_message_id;
  end if;

  update public.messages
  set viewed_at = clock_timestamp(),
      deleted = true,
      text = '[Viewed once]'
  where id = p_message_id;

  update public.conversations
  set updated_at = clock_timestamp()
  where id = message_row.conversation_id;

  return query
  select message_row.message_type, message_content, message_row.attachment_path;
end;
$$;

revoke all on function public.send_view_once_message(text, uuid, text, text, text)
  from public, anon;
revoke all on function public.consume_view_once_message(uuid)
  from public, anon;
grant execute on function public.send_view_once_message(text, uuid, text, text, text)
  to authenticated;
grant execute on function public.consume_view_once_message(uuid)
  to authenticated;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'chat-attachments',
  'chat-attachments',
  false,
  10485760,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic',
    'audio/mp4', 'audio/m4a', 'audio/aac', 'audio/mpeg',
    'audio/webm', 'audio/ogg', 'audio/3gpp', 'audio/x-m4a'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Participants read chat attachments" on storage.objects;
create policy "Participants read chat attachments"
on storage.objects for select to authenticated
using (
  bucket_id = 'chat-attachments'
  and exists (
    select 1
    from public.messages m
    join public.conversations c on c.id = m.conversation_id
    where m.attachment_path = storage.objects.name
      and not m.deleted
      and (not m.view_once or m.viewed_at is null)
      and (
        c.user_id = (select auth.uid())
        or (
          c.doctor_id = (select auth.uid())
          and (select public.is_active_doctor())
        )
      )
  )
);

drop policy if exists "Participants upload chat attachments" on storage.objects;
create policy "Participants upload chat attachments"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'chat-attachments'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Participants delete chat attachments" on storage.objects;
create policy "Participants delete chat attachments"
on storage.objects for delete to authenticated
using (
  bucket_id = 'chat-attachments'
  and (
    (
      (storage.foldername(name))[1] = (select auth.uid())::text
      and (
        not exists (
          select 1 from public.messages m where m.attachment_path = storage.objects.name
        )
        or exists (
          select 1
          from public.messages m
          where m.attachment_path = storage.objects.name
            and m.sender_id = (select auth.uid())
        )
      )
    )
    or exists (
      select 1
      from public.messages m
      join public.conversations c on c.id = m.conversation_id
      where m.attachment_path = storage.objects.name
        and m.view_once
        and m.viewed_at is not null
        and (
          c.user_id = (select auth.uid())
          or (
            c.doctor_id = (select auth.uid())
            and (select public.is_active_doctor())
          )
        )
    )
  )
);
