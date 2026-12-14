# Supabase doctor support setup

The doctor portal and mobile app use Supabase Auth, Postgres, and Realtime.
Doctors self-register with their name, verified email, and country. Their
portal access remains disabled until an active doctor administrator approves
their application.

## Set up the Supabase project

1. Create a Supabase project and enable **Email** sign-in in Authentication >
   Providers. Email confirmation is optional:
   - To verify email addresses, enable confirmations and configure a custom
     SMTP provider in Authentication > SMTP Settings. Supabase's built-in SMTP
     service is for testing and only sends to authorized team addresses.
   - To avoid SMTP, disable email confirmations. Supabase Auth will allow
     immediate sign-in; doctor applications still remain pending until an
     administrator approves them. Verify a doctor's contact details before
     approval. Password reset emails still require working email delivery; with
     no SMTP, Supabase's built-in service only sends to authorized team
     addresses.
2. In the SQL Editor, run
   [`supabase/migrations/20261207000000_initial_schema.sql`](../supabase/migrations/20261207000000_initial_schema.sql).
   It creates the profile, doctor, journal, advice, conversation, and message
   tables, country fields, access policies, doctor application/approval
   functions, a private profile-photo Storage bucket, and Realtime publication
   entries. It also removes the retired doctor invitation table and RPCs. Re-run
   this idempotent script after updates so the database matches the app.
3. Copy `.env.example` to `.env`. Set both the project URL and the client-side
   publishable/anon key as `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The key alone is not enough. Never put the
   `service_role` key in this app or the doctor portal.
4. In Authentication > URL Configuration, set the app's Site URL and add the
   mobile/portal domains to the allowed redirect URLs.    For local web testing, allow `http://localhost:8081/**` and
   `http://127.0.0.1:8081/**` for the Expo app. If you use port 8083, allow
   `http://localhost:8083/**` and `http://127.0.0.1:8083/**` as well. Include
   the production app URL and native app scheme.
5. After the initial schema is installed, run
   [`supabase/migrations/20261214000000_chat_media_and_view_once.sql`](../supabase/migrations/20261214000000_chat_media_and_view_once.sql).
   It adds private chat attachments, image and voice-note message types, and
   view-once messages. Apply it before using the media composer in either the
   app or doctor portal.
6. Then run
   [`supabase/migrations/20261214010000_fix_chat_attachment_policy_recursion.sql`](../supabase/migrations/20261214010000_fix_chat_attachment_policy_recursion.sql).
   It avoids an RLS policy loop when inserting regular media messages.

Start the app with `npm run web` or `npx expo start`. Expo reads `.env` values
with the `EXPO_PUBLIC_` prefix. Restart the dev server after changing them.

## Open the doctor portal locally

The doctor portal is a separate static HTML page; it does not run on the Expo
app's port. Build it and serve the generated folder from the project root:

```bash
npm run build:doctor
python -m http.server 8082 --bind 127.0.0.1 --directory dist-doctor
```

Then open `http://localhost:8082`. The source
[`doctor-chat-panel.html`](../doctor-chat-panel.html) is a build template; use
the generated `dist-doctor` page for local testing or deployment.

## Bootstrap the first doctor administrator

Create the first administrator directly in the Supabase Dashboard so new
doctor applications can be reviewed:

1. Create the administrator's account under Authentication > Users and mark
   the email as confirmed.
2. In the SQL Editor, insert the matching active doctor administrator, using
   the account email and a suitable display name:

   ```sql
   insert into public.doctors (
     id, email, display_name, specialty, country_code,
     application_status, active, is_admin
   )
   select id, lower(email), 'Doctor Administrator', 'Support Doctor',
          'YOUR_COUNTRY_CODE', 'approved', true, true
   from auth.users
   where lower(email) = lower('admin@example.com')
   on conflict (id) do update
     set country_code = excluded.country_code, application_status = 'approved',
         active = true, is_admin = true;
   ```

   Replace `YOUR_COUNTRY_CODE` with the administrator's ISO alpha-2 country
   code (for example `US`).

3. Build the portal with `npm run build:doctor` and deploy the contents of
   `dist-doctor` to a static host. The build reads the Supabase URL and public
   key from `.env` and embeds them in the generated page.
4. Sign in to the portal, then open the doctor-applications button to review
   applicants. Approve a verified doctor to enable their portal access, or
   reject the application. Doctors can sign up directly from the portal and
   choose their country; there are no invitation codes.

## Data migration notes

The code change does not copy data out of the old Firebase project. Export
existing profiles, doctors, advice notes, conversations, and messages from
Firebase and import them into the matching Supabase tables before switching
users over. Firebase password credentials cannot be reused directly; users
must create or reset their accounts through Supabase Auth. Keep the Firebase
project available until its data has been verified in Supabase.

Doctor country codes are ISO 3166-1 alpha-2 values (for example `US`); select
the administrator's real country in the bootstrap SQL. Patients can choose
from countries with active doctors and start a conversation with a selected
doctor. Journal rows are protected by owner-only row-level security. The
`profile-photos` Storage bucket is private, and each user can access files only
beneath their own user-ID folder.

Chat images and voice notes use the private `chat-attachments` bucket. Uploads
are limited to 10 MB, and voice notes stop at five minutes. Either participant
can mark an individual text, image, or voice message as **View once**; its
payload is removed and media storage is cleaned up when the recipient opens it.
This feature cannot prevent screenshots, screen recordings, or external
photography. Microphone access requires permission; production web deployments
must use HTTPS.

## Troubleshooting

- If the app says Supabase is not configured, check the two `EXPO_PUBLIC_`
  values in `.env` and restart Expo.
- If a doctor cannot access chats, confirm their email is verified and their
  application has been approved by an active administrator.
- If doctors or messages do not update live, confirm the migration added the
  `doctors`, `conversations`, and `messages` tables to `supabase_realtime`.
- If an image or voice note fails with code `42P17`, run the chat attachment
  policy-recursion migration in the SQL Editor.
