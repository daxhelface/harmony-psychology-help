# Supabase doctor support setup

Doctor accounts require an invitation code from the JSON pool and a verified
email address. Redeeming a code activates the profile automatically; doctors
do not wait for individual admin approval. Every active doctor can view and
reply to every patient conversation, regardless of which doctor the patient
selected. The patient chat screen discloses this shared-inbox access.

## Deploy and load codes

1. Enable **Email/Password** in Firebase Authentication. Add `localhost` and
   the hosted portal domain under Authentication > Settings > Authorized
   domains.
2. Build the portal and deploy the Firestore Rules and Hosting:

   ```powershell
   npm.cmd run build:doctor
   npx.cmd --yes firebase-tools@latest deploy --only firestore:rules,hosting --project harmony-cycology-help
   ```

   Deploying `firestore.rules` replaces the project's current rules. Review
   them against any Firebase collections used outside this app before
   deploying.
3. Sign in to the portal with the one-time code administrator account and use
   the JSON import button to import `invitation-code-pool.json`. The account
   needs both `doctor` and `doctorAdmin` custom claims. This import is a
   one-time pool setup, not an approval step for each doctor. Firestore stores
   code hashes; each imported code expires after seven days and can be used
   once.

## Doctor signup and shared inbox

1. The doctor signs up with a pool code, verifies their email, then signs in
   with the same code. Firestore atomically consumes the code and creates an
   active doctor profile.
2. Patients can continue selecting a doctor in Sikio-Chart. The conversation
   is added to the shared inbox, where any active doctor can read and reply.
3. Firestore Rules require an active, email-verified doctor profile for access
   to patient conversations and messages.

If signup says a code is invalid, confirm the JSON pool was imported and the
code is unused and unexpired. If Firestore denies activation, deploy the latest
rules. If sign-in reports an internal Firebase error, confirm Email/Password
is enabled and the portal domain is authorized.
