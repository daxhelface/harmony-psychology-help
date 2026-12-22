# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Supabase setup

The app and doctor portal use Supabase for authentication, Postgres data, and
realtime chat. The SQL migration also creates country-based doctor matching,
private cloud journal entries, and a private profile-photo bucket. Before
running the app:

1. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY` from your Supabase project's API settings.
2. Run the base SQL migration at
   [`supabase/migrations/20261207000000_initial_schema.sql`](./supabase/migrations/20261207000000_initial_schema.sql)
   in the Supabase SQL Editor. This creates `public.profiles` and the other
   required tables, policies, and Storage settings.
3. Run the invitation migration at
   [`supabase/migrations/20261209000000_doctor_invitation_codes.sql`](./supabase/migrations/20261209000000_doctor_invitation_codes.sql)
   in the SQL Editor, followed by the doctor registration migration at
   [`supabase/migrations/20261209143400_doctor_registration_fields.sql`](./supabase/migrations/20261209143400_doctor_registration_fields.sql),
   then run
   [`supabase/migrations/20261209150000_encrypted_doctor_chat.sql`](./supabase/migrations/20261209150000_encrypted_doctor_chat.sql)
   to enable encrypted chat, public-key storage, and doctor photos. Finally run
   [`supabase/migrations/20261209160000_doctor_self_activation.sql`](./supabase/migrations/20261209160000_doctor_self_activation.sql)
   to activate self-registered doctors without an admin account.
   The batch-generation migration at
   [`supabase/migrations/20261209140800_doctor_invite_batches.sql`](./supabase/migrations/20261209140800_doctor_invite_batches.sql)
   is only needed for legacy admin invitation tools.
4. Install dependencies and start Expo:

   ```bash
   npm install
   npm run web
   ```

Never use a Supabase `service_role` key in the app. Existing Firebase records
and accounts are not automatically copied; see
[`docs/doctor-support-setup.md`](./docs/doctor-support-setup.md) for doctor
portal setup and migration notes.
See [`docs/doctor-chat-encryption.md`](./docs/doctor-chat-encryption.md) for
recovery-key handling and encryption limitations.

Patients and doctors select a country using its ISO country code; patients are
shown doctors registered for the same country. Journal entries are private to
their owner. Profile photos are stored in the private `profile-photos` bucket
and displayed using temporary signed URLs.

Doctors sign up on the doctor website by selecting their country and entering
their specialty and description. Their details are saved to Supabase and the
account activates automatically after email confirmation. No admin account or
approval is needed. This is self-registration,
not independent verification of a doctor's qualifications. Configure
custom SMTP in Supabase Authentication settings to send confirmation emails to
addresses outside the project's authorized team. Never put SMTP credentials in
the app or portal. See [`docs/doctor-invitations.md`](./docs/doctor-invitations.md)
for details on the legacy optional invitation tools.

## Sikio-Chart website and doctor panel

Build the static website and doctor panel with `npm.cmd run build:doctor`.
The generated site includes the home page, About Us, Privacy Policy, Terms of
Service, and `/doctor-login/`. Public pages are listed in `sitemap.xml`; the
doctor login route is excluded from indexing in both page metadata and
`robots.txt`. Set `SITE_URL` in the deployment environment to the site's
canonical public URL when it differs from Netlify's detected site URL.

The public patient contact entry point is the Sikio-Chart phone line. The
doctor panel retains its existing authenticated dashboard and encrypted chat.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
