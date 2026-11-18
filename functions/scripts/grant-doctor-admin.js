"use strict";

const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    throw new Error("Usage: npm run grant-doctor-admin -- admin@example.com");
  }

  initializeApp();
  const auth = getAuth();
  const user = await auth.getUserByEmail(email);
  await auth.setCustomUserClaims(user.uid, {
    ...user.customClaims,
    doctor: true,
    doctorAdmin: true,
  });

  console.log(`Doctor administrator enabled for ${email}. Sign out and sign in again.`);
}

main().catch((error) => {
  console.error("Could not grant doctor administrator access:", error);
  process.exitCode = 1;
});
