# Doctor chat encryption and recovery

The patient app and doctor portal encrypt new message contents on the sender's
device before sending them to Supabase. Each account has a key pair: the public
key is stored in `public.chat_public_keys`, while the private key stays on the
user's device or browser. Supabase still handles authentication, realtime
delivery, and storage of ciphertext.

## Setup

Apply `supabase/migrations/20261209150000_encrypted_doctor_chat.sql` in the
Supabase SQL Editor after the base schema and doctor-registration migrations.
Rebuild and deploy the doctor portal with `npm run build:doctor`, and install
the updated patient app.

## First sign-in and recovery

- The doctor portal protects its local private key with the doctor's account
  password. The patient app stores its private key in device secure storage; a
  web session keeps it in session storage.
- On first setup, the app or portal displays a recovery key once. Save it in a
  trusted password manager or another private location before continuing.
- When restoring on another device/browser, enter the recovery key in the
  secure-chat restore prompt. It must match the public key already registered
  to the account.
- Supabase passwords and email verification cannot recreate a lost private
  key. If the private key and recovery key are both lost, previously encrypted
  messages cannot be decrypted.

## Security limitations

Message contents are encrypted before upload, but participant IDs, timestamps,
delivery/read state, and other database metadata remain visible to Supabase.
This implementation does not provide forward secrecy, and it has not received
an independent cryptographic audit. Messages stored before this migration are
not retroactively encrypted.
