create or replace function public.admin_create_doctor_invites()
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_code text;
  invite_codes text[] := array[]::text[];
  code_index integer;
begin
  if not public.is_doctor_admin() then
    raise exception 'Only an active doctor administrator can create invitation codes'
      using errcode = '42501';
  end if;

  for code_index in 1..30 loop
    invite_code := upper(encode(extensions.gen_random_bytes(18), 'hex'));
    insert into public.doctor_invites (token_hash, created_by)
    values (
      encode(extensions.digest(invite_code, 'sha256'), 'hex'),
      auth.uid()
    );
    invite_codes := array_append(invite_codes, invite_code);
  end loop;

  return invite_codes;
end;
$$;

revoke all on function public.admin_create_doctor_invites() from public, anon;
grant execute on function public.admin_create_doctor_invites() to authenticated;
