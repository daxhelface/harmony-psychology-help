create table if not exists public.doctor_invites (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid references public.doctors (id) on delete set null,
  created_at timestamptz not null default now(),
  redeemed_by uuid unique references auth.users (id) on delete set null,
  redeemed_at timestamptz,
  revoked_at timestamptz
);

alter table public.doctor_invites enable row level security;
revoke all on table public.doctor_invites from public, anon, authenticated;

create or replace function public.admin_create_doctor_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_code text;
begin
  if not public.is_doctor_admin() then
    raise exception 'Only an active doctor administrator can create invitation codes'
      using errcode = '42501';
  end if;

  invite_code := upper(encode(extensions.gen_random_bytes(18), 'hex'));
  insert into public.doctor_invites (token_hash, created_by)
  values (
    encode(extensions.digest(invite_code, 'sha256'), 'hex'),
    auth.uid()
  );
  return invite_code;
end;
$$;

create or replace function public.redeem_doctor_invite_for_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_code text;
  invite_id uuid;
  applicant_name text;
  applicant_country_code text;
begin
  if new.raw_user_meta_data ->> 'account_type' is distinct from 'doctor' then
    return new;
  end if;

  invite_code := upper(btrim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  applicant_name := btrim(coalesce(new.raw_user_meta_data ->> 'name', ''));
  applicant_country_code := upper(btrim(coalesce(new.raw_user_meta_data ->> 'country_code', '')));

  if invite_code !~ '^[A-F0-9]{36}$' then
    raise exception 'Enter a valid doctor invitation code'
      using errcode = '22023';
  end if;
  if applicant_name = '' or char_length(applicant_name) > 120 then
    raise exception 'Enter a valid name' using errcode = '22023';
  end if;
  if applicant_country_code !~ '^[A-Z]{2}$' then
    raise exception 'Choose a valid country' using errcode = '22023';
  end if;
  if new.email is null then
    raise exception 'A doctor account must use an email address'
      using errcode = '22023';
  end if;

  select i.id
    into invite_id
    from public.doctor_invites i
    where i.token_hash = encode(extensions.digest(invite_code, 'sha256'), 'hex')
      and i.redeemed_at is null
      and i.revoked_at is null
    for update;

  if invite_id is null then
    raise exception 'This invitation code is invalid, revoked, or already used'
      using errcode = '22023';
  end if;

  update public.doctor_invites
  set redeemed_by = new.id,
      redeemed_at = now()
  where id = invite_id;

  new.raw_user_meta_data :=
    coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'invite_code';
  return new;
end;
$$;

drop trigger if exists redeem_doctor_invite_before_signup on auth.users;
create trigger redeem_doctor_invite_before_signup
before insert on auth.users
for each row execute function public.redeem_doctor_invite_for_signup();

create or replace function public.create_doctor_for_invited_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data ->> 'account_type' = 'doctor' then
    insert into public.doctors (
      id,
      email,
      display_name,
      specialty,
      country_code,
      application_status,
      active,
      is_admin
    )
    values (
      new.id,
      lower(new.email),
      btrim(new.raw_user_meta_data ->> 'name'),
      'Support Doctor',
      upper(new.raw_user_meta_data ->> 'country_code'),
      'pending',
      false,
      false
    );
  end if;
  return new;
end;
$$;

drop trigger if exists create_doctor_after_invited_signup on auth.users;
create trigger create_doctor_after_invited_signup
after insert on auth.users
for each row execute function public.create_doctor_for_invited_user();

create or replace function public.submit_doctor_application(
  applicant_name text,
  applicant_country_code text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Doctor applications require an invitation code. Create your account through the doctor portal.'
    using errcode = '42501';
end;
$$;

revoke all on function public.admin_create_doctor_invite() from public, anon;
grant execute on function public.admin_create_doctor_invite() to authenticated;
revoke all on function public.submit_doctor_application(text, text) from public, anon, authenticated;
revoke all on function public.redeem_doctor_invite_for_signup() from public, anon, authenticated;
revoke all on function public.create_doctor_for_invited_user() from public, anon, authenticated;
