# Doctor invitation codes

Apply the initial schema migration first, then run
`supabase/migrations/20261209000000_doctor_invitation_codes.sql` in the
Supabase SQL Editor, followed by
`supabase/migrations/20261209143400_doctor_registration_fields.sql`,
`supabase/migrations/20261209150000_encrypted_doctor_chat.sql`, and
`supabase/migrations/20261209160000_doctor_self_activation.sql`.
The batch-generation migration `supabase/migrations/20261209140800_doctor_invite_batches.sql`
is only needed for legacy admin invitation tools.

After setting the Supabase URL and publishable/anon key in `.env`, build the
portal with `npm run build:doctor`; deploy the generated `dist-doctor` folder.

Doctors create accounts on the doctor website without an invitation code. They
choose a country, provide their specialty and a description, and verify their
email. Their details are saved to `public.doctors`; the account is activated
automatically after email confirmation, with no admin account or approval
step. Self-registration does not independently verify professional
qualifications.

The optional invitation-code generation panel is a legacy feature for projects
that still use an administrator account. It is not required for normal doctor
signup.

After signup, doctors sign in with their personal email address and password,
set up their chat encryption key, and can communicate with patients through
the doctor website.
