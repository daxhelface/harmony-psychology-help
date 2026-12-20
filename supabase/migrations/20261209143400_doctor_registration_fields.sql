alter table public.doctors
  add column if not exists description text not null default '';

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
  applicant_specialty text;
  applicant_description text;
begin
  if new.raw_user_meta_data ->> 'account_type' is distinct from 'doctor' then
    return new;
  end if;

  applicant_name := btrim(coalesce(new.raw_user_meta_data ->> 'name', ''));
  applicant_country_code := upper(btrim(coalesce(new.raw_user_meta_data ->> 'country_code', '')));
  applicant_specialty := btrim(coalesce(new.raw_user_meta_data ->> 'specialty', ''));
  applicant_description := btrim(coalesce(new.raw_user_meta_data ->> 'description', ''));
  invite_code := upper(btrim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));

  if applicant_name = '' or char_length(applicant_name) > 120 then
    raise exception 'Enter a valid name' using errcode = '22023';
  end if;
  if applicant_country_code !~ '^[A-Z]{2}$' then
    raise exception 'Choose a valid country' using errcode = '22023';
  end if;
  if applicant_specialty = '' or char_length(applicant_specialty) > 120 then
    raise exception 'Enter a valid specialty or area of practice'
      using errcode = '22023';
  end if;
  if applicant_description = '' or char_length(applicant_description) > 1200 then
    raise exception 'Enter a description of your experience and services'
      using errcode = '22023';
  end if;
  if new.email is null then
    raise exception 'A doctor account must use an email address'
      using errcode = '22023';
  end if;

  if invite_code <> '' then
    if invite_code !~ '^[A-F0-9]{36}$' then
      raise exception 'Enter a valid doctor invitation code'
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
  end if;

  new.raw_user_meta_data :=
    coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'invite_code';
  return new;
end;
$$;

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
      description,
      country_code,
      application_status,
      active,
      is_admin
    )
    values (
      new.id,
      lower(new.email),
      btrim(new.raw_user_meta_data ->> 'name'),
      btrim(new.raw_user_meta_data ->> 'specialty'),
      btrim(new.raw_user_meta_data ->> 'description'),
      upper(new.raw_user_meta_data ->> 'country_code'),
      'pending',
      false,
      false
    );
  end if;
  return new;
end;
$$;

drop function if exists public.admin_list_doctor_applications();
create function public.admin_list_doctor_applications()
returns table (
  doctor_id uuid,
  doctor_name text,
  doctor_email text,
  doctor_country_code text,
  application_status text,
  created_at timestamptz,
  doctor_specialty text,
  doctor_description text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_doctor_admin() then
    raise exception 'Only an active doctor administrator can review applications'
      using errcode = '42501';
  end if;

  return query
  select
    d.id,
    d.display_name,
    d.email,
    d.country_code,
    d.application_status,
    d.created_at,
    d.specialty,
    d.description
  from public.doctors d
  join auth.users u on u.id = d.id and u.email_confirmed_at is not null
  where not d.is_admin
  order by d.created_at desc;
end;
$$;

revoke all on function public.admin_list_doctor_applications() from public, anon, authenticated;
grant execute on function public.admin_list_doctor_applications() to authenticated;
