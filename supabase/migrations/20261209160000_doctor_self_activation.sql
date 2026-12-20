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
      'approved',
      true,
      false
    );
  end if;
  return new;
end;
$$;

update public.doctors
set active = true,
    application_status = 'approved',
    updated_at = now()
where application_status = 'pending'
  and not is_admin;

revoke select on table public.doctors from public, anon, authenticated;
grant select (
  id,
  display_name,
  specialty,
  description,
  country_code,
  photo_url,
  application_status,
  active,
  is_admin
) on table public.doctors to authenticated;

do $$
begin
  if exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'doctors'
  ) then
    alter publication supabase_realtime drop table public.doctors;
  end if;
end;
$$;
