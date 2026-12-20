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

drop policy if exists "Participants send messages as themselves"
  on public.messages;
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

drop policy if exists "Participants delete chat attachments"
  on storage.objects;
create policy "Participants delete chat attachments"
on storage.objects for delete to authenticated
using (
  bucket_id = 'chat-attachments'
  and (
    (
      (storage.foldername(name))[1] = (select auth.uid())::text
      and (
        not exists (
          select 1
          from public.messages m
          where m.attachment_path = storage.objects.name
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
