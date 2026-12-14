# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Supabase setup

The app and doctor portal use Supabase for authentication, Postgres data, and
realtime chat. The SQL migration also creates country-based doctor matching,
private cloud journal entries, and a private profile-photo bucket. Before
running the app:

1. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY` from your Supabase project's API settings.
2. Run the SQL migration at
   [`supabase/migrations/20261207000000_initial_schema.sql`](./supabase/migrations/20261207000000_initial_schema.sql)
   in the Supabase SQL Editor. This creates `public.profiles` and the other
   required tables, policies, and Storage settings.
3. Run
   [`supabase/migrations/20261214000000_chat_media_and_view_once.sql`](./supabase/migrations/20261214000000_chat_media_and_view_once.sql)
   to enable chat images, voice notes, and optional view-once messages.
4. Run
   [`supabase/migrations/20261214010000_fix_chat_attachment_policy_recursion.sql`](./supabase/migrations/20261214010000_fix_chat_attachment_policy_recursion.sql)
   to avoid recursive RLS checks when inserting regular media messages.
5. Install dependencies and start Expo:

   ```bash
   npm install
   npm run web
   ```

Never use a Supabase `service_role` key in the app. Existing Firebase records
and accounts are not automatically copied; see
[`docs/doctor-support-setup.md`](./docs/doctor-support-setup.md) for doctor
portal setup and migration notes.

Doctors register using their ISO country code. Patients can choose among
countries that have active doctors and select a doctor there. Journal entries
are private to their owner. Profile photos are stored in the private
`profile-photos` bucket and displayed using temporary signed URLs.

Doctors can create an account without an invitation code. After verifying
their email, their application stays pending until an administrator approves
it in the doctor portal.

Chat images and voice notes are limited to 10 MB; voice notes stop after five
minutes. View-once messages are removed for both participants after the
recipient opens them, but the app cannot prevent screenshots or screen
recordings.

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
