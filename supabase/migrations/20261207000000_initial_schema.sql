create extension if not exists pgcrypto with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text not null default '',
  photo_url text,
  country_code text,
  favourite text[] not null default '{}',
  identity text,
  age integer check (age is null or age between 1 and 120),
  interest text,
  profile_complete boolean not null default false,
  account_stage text not null default 'pending_verification',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.doctors (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null,
  specialty text not null default 'Support Doctor',
  country_code text,
  active boolean not null default true,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.doctor_invites (
  token_hash text primary key,
  email text not null,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_by uuid references auth.users (id),
  used_at timestamptz
);

create table if not exists public.conversations (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  doctor_id uuid not null references public.doctors (id),
  last_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversation_id_matches_participants
    check (id = user_id::text || '_' || doctor_id::text)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id text not null references public.conversations (id) on delete cascade,
  sender text not null check (sender in ('user', 'doctor')),
  sender_id uuid not null references auth.users (id) on delete cascade,
  receiver_id uuid not null references auth.users (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 5000),
  read boolean not null default false,
  read_at timestamptz,
  edited boolean not null default false,
  edited_at timestamptz,
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.advice_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text not null,
  image text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists country_code text;
alter table public.doctors
  add column if not exists country_code text;

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text,
  name text,
  entry_date date not null,
  entry_time time not null,
  content text not null,
  mood smallint check (mood is null or mood between 1 and 5),
  created_at timestamptz not null default now()
);

create index if not exists conversations_doctor_updated_idx
  on public.conversations (doctor_id, updated_at desc);
create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at);
create index if not exists advice_notes_user_updated_idx
  on public.advice_notes (user_id, updated_at desc);
create index if not exists journal_entries_user_created_idx
  on public.journal_entries (user_id, created_at desc);

create or replace function public.is_active_doctor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.doctors d
    where d.id = auth.uid() and d.active
  );
$$;

create or replace function public.is_doctor_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.doctors d
    where d.id = auth.uid() and d.active and d.is_admin
  );
$$;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id, email, name, photo_url, country_code, favourite, identity, interest, account_stage
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'country_code',
    coalesce(
      array(select jsonb_array_elements_text(new.raw_user_meta_data -> 'favourite')),
      '{}'::text[]
    ),
    new.raw_user_meta_data ->> 'identity',
    new.raw_user_meta_data ->> 'interest',
    coalesce(new.raw_user_meta_data ->> 'account_stage', 'pending_verification')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create or replace function public.guard_conversation_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id or new.user_id <> old.user_id or new.doctor_id <> old.doctor_id then
    raise exception 'Conversation participants cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_conversation_identity on public.conversations;
create trigger protect_conversation_identity
before update on public.conversations
for each row execute function public.guard_conversation_identity();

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

drop trigger if exists protect_message_update on public.messages;
create trigger protect_message_update
before update on public.messages
for each row execute function public.guard_message_update();

create or replace function public.create_doctor_invite(invited_email text)
returns table (token text, email text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_token text;
  normalized_email text := lower(trim(invited_email));
  invite_expiry timestamptz := now() + interval '7 days';
begin
  if not public.is_doctor_admin() then
    raise exception 'Only an active doctor administrator can invite doctors'
      using errcode = '42501';
  end if;
  if normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid doctor email address' using errcode = '22023';
  end if;

  generated_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.doctor_invites (token_hash, email, created_by, expires_at)
  values (
    encode(extensions.digest(generated_token, 'sha256'), 'hex'),
    normalized_email,
    auth.uid(),
    invite_expiry
  );
  return query select generated_token, normalized_email, invite_expiry;
end;
$$;

drop function if exists public.redeem_doctor_invite(text, text, text);

create or replace function public.redeem_doctor_invite(
  invite_token text,
  doctor_name text,
  doctor_specialty text default 'Support Doctor',
  doctor_country_code text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_row public.doctor_invites%rowtype;
  auth_email text;
  verified_at timestamptz;
  normalized_name text := trim(doctor_name);
  normalized_specialty text := trim(doctor_specialty);
  normalized_country_code text := upper(trim(doctor_country_code));
begin
  if auth.uid() is null then
    raise exception 'Sign in before activating a doctor account'
      using errcode = '28000';
  end if;
  select lower(u.email), u.email_confirmed_at
    into auth_email, verified_at
    from auth.users u
    where u.id = auth.uid();
  if verified_at is null then
    raise exception 'Verify your email address before activating your doctor account'
      using errcode = '42501';
  end if;
  if normalized_name = '' or char_length(normalized_name) > 120
    or normalized_specialty = '' or char_length(normalized_specialty) > 120 then
    raise exception 'Enter a valid name and specialty' using errcode = '22023';
  end if;
  if normalized_country_code is null or normalized_country_code !~ '^[A-Z]{2}$' then
    raise exception 'Choose a valid country' using errcode = '22023';
  end if;
  if invite_token is null or char_length(invite_token) <> 64 then
    raise exception 'The invitation is invalid or expired' using errcode = '22023';
  end if;

  select * into invite_row
  from public.doctor_invites i
  where i.token_hash = encode(extensions.digest(invite_token, 'sha256'), 'hex')
  for update;
  if not found or invite_row.email <> auth_email
    or invite_row.expires_at <= now()
    or (invite_row.used_by is not null and invite_row.used_by <> auth.uid()) then
    raise exception 'The invitation is invalid, expired, or assigned to another email'
      using errcode = '42501';
  end if;

  update public.doctor_invites
  set used_by = auth.uid(), used_at = coalesce(used_at, now())
  where token_hash = invite_row.token_hash;

  insert into public.doctors (id, email, display_name, specialty, country_code)
  values (
    auth.uid(),
    auth_email,
    normalized_name,
    normalized_specialty,
    normalized_country_code
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = excluded.display_name,
        specialty = excluded.specialty,
        country_code = excluded.country_code,
        active = true,
        updated_at = now();
end;
$$;

create or replace function public.admin_list_doctor_invites()
returns table (
  invited_email text,
  doctor_name text,
  doctor_country_code text,
  invite_status text,
  created_at timestamptz,
  expires_at timestamptz,
  used_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_doctor_admin() then
    raise exception 'Only an active doctor administrator can view invitations'
      using errcode = '42501';
  end if;

  return query
  select
    i.email,
    coalesce(d.display_name, ''),
    d.country_code,
    case
      when i.used_at is not null then 'used'
      when i.expires_at <= now() then 'expired'
      else 'pending'
    end,
    i.created_at,
    i.expires_at,
    i.used_at
  from public.doctor_invites i
  left join public.doctors d on d.id = i.used_by
  order by i.created_at desc;
end;
$$;

revoke all on function public.create_doctor_invite(text) from public, anon;
revoke all on function public.redeem_doctor_invite(text, text, text, text) from public, anon;
revoke all on function public.admin_list_doctor_invites() from public, anon;
grant execute on function public.create_doctor_invite(text) to authenticated;
grant execute on function public.redeem_doctor_invite(text, text, text, text) to authenticated;
grant execute on function public.admin_list_doctor_invites() to authenticated;

alter table public.profiles enable row level security;
alter table public.doctors enable row level security;
alter table public.doctor_invites enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.advice_notes enable row level security;
alter table public.journal_entries enable row level security;

grant select, insert, update on public.profiles to authenticated;
grant select on public.doctors to authenticated;
grant select, insert, update on public.conversations to authenticated;
grant select, insert, update on public.messages to authenticated;
grant select, insert, update, delete on public.advice_notes to authenticated;
grant select, insert, delete on public.journal_entries to authenticated;

drop policy if exists "Profiles visible to owner and assigned doctor" on public.profiles;
create policy "Profiles visible to owner and assigned doctor"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or (
    (select public.is_active_doctor())
    and exists (
      select 1 from public.conversations c
      where c.user_id = profiles.id and c.doctor_id = (select auth.uid())
    )
  )
);
drop policy if exists "Users create own profile" on public.profiles;
create policy "Users create own profile"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()));
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "Read active doctors or own doctor record" on public.doctors;
create policy "Read active doctors or own doctor record"
on public.doctors for select to authenticated
using (active or id = (select auth.uid()));

drop policy if exists "Conversation participants read" on public.conversations;
create policy "Conversation participants read"
on public.conversations for select to authenticated
using (
  user_id = (select auth.uid())
  or (
    doctor_id = (select auth.uid())
    and (select public.is_active_doctor())
  )
);
drop policy if exists "Patients create conversations with active doctors" on public.conversations;
create policy "Patients create conversations with active doctors"
on public.conversations for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.doctors d
    where d.id = conversations.doctor_id and d.active
  )
);
drop policy if exists "Participants update conversation metadata" on public.conversations;
create policy "Participants update conversation metadata"
on public.conversations for update to authenticated
using (
  user_id = (select auth.uid())
  or (doctor_id = (select auth.uid()) and (select public.is_active_doctor()))
)
with check (
  user_id = (select auth.uid())
  or (doctor_id = (select auth.uid()) and (select public.is_active_doctor()))
);

drop policy if exists "Conversation participants read messages" on public.messages;
create policy "Conversation participants read messages"
on public.messages for select to authenticated
using (
  exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and (
        c.user_id = (select auth.uid())
        or (
          c.doctor_id = (select auth.uid())
          and (select public.is_active_doctor())
        )
      )
  )
);
drop policy if exists "Participants send messages as themselves" on public.messages;
create policy "Participants send messages as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and char_length(text) between 1 and 5000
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
drop policy if exists "Participants update their message or read status" on public.messages;
create policy "Participants update their message or read status"
on public.messages for update to authenticated
using (sender_id = (select auth.uid()) or receiver_id = (select auth.uid()))
with check (sender_id = (select auth.uid()) or receiver_id = (select auth.uid()));

drop policy if exists "Users manage their advice notes" on public.advice_notes;
create policy "Users manage their advice notes"
on public.advice_notes for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users manage their journal entries" on public.journal_entries;
create policy "Users manage their journal entries"
on public.journal_entries for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'profile-photos',
  'profile-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users read own profile photos" on storage.objects;
create policy "Users read own profile photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Users upload own profile photos" on storage.objects;
create policy "Users upload own profile photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Users update own profile photos" on storage.objects;
create policy "Users update own profile photos"
on storage.objects for update to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Users delete own profile photos" on storage.objects;
create policy "Users delete own profile photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'doctors'
  ) then
    alter publication supabase_realtime add table public.doctors;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;

notify pgrst, 'reload schema';
