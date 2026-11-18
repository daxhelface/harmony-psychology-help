# Sikio-Chart doctor support setup

The doctor portal is invitation-only. Firebase callable functions issue a
one-time code and bind it to one email address. A doctor verifies that email,
creates an account, and redeems the code once before being granted the doctor
custom claim. Afterwards the doctor signs in with email and password. Patients
can choose an active doctor from the Chat screen.

## One-time setup

1. Enable **Email/Password** in Firebase Authentication.
   For local preview, add `localhost` to Authentication > Settings >
   Authorized domains. Add the deployed portal's domain there as well.
2. Install Firebase CLI and authenticate as a project administrator:

   ```powershell
   npx firebase-tools login
   ```

3. Install and deploy the functions and Firestore rules:

   ```powershell
   npm install --prefix functions
   npx firebase-tools deploy --only functions,firestore:rules
   ```

   Deploying `firestore.rules` replaces the project's current Firestore rules.
   Review them against any Firebase collections used outside this app before
   deploying.

4. Create the first doctor-admin account in Firebase Authentication, then grant
   it the admin claim using Application Default Credentials:

   ```powershell
   gcloud auth application-default login
   npm run grant-doctor-admin --prefix functions -- admin@example.com
   ```

   The administrator must sign out of the doctor portal and sign in again to
   refresh the custom claims.

5. Build and deploy the hosted doctor portal:

   ```powershell
   npm run build:doctor
   npx firebase-tools deploy --only hosting
   ```

## Inviting doctors

Sign in to the hosted portal as the doctor administrator and use the person-plus
button. Enter the doctor's email address, then send the generated invitation
link privately. Each code can activate only one account; it expires after seven
days and can only be redeemed by a verified account with the invited email.
Expired unused codes can be issued again; redeemed codes cannot.

Send invitation links privately. The portal masks the activation code and
removes it from the address bar after opening the link. Do not use the code as
the doctor's regular password; regular sign-in still requires email and
password.

If sign-in reports an internal Firebase error, confirm Email/Password is
enabled and the current portal domain is authorized in Firebase Authentication.

If the error happens after sign-in and the browser console shows a CORS or
preflight error for `redeemDoctorInvite`, the activation callable is not
reachable. Authenticate the Firebase CLI and deploy the functions:

```powershell
npx firebase-tools login
npx firebase-tools deploy --only functions
```

Confirm deployment targets the project in `.firebaserc` and the function region
is `us-central1`.

Existing conversations assigned to the old hard-coded `doctor1` account are
not reassigned automatically. Choose which approved doctor should inherit those
conversations and migrate them before expecting them to appear in the new
doctor inbox.
