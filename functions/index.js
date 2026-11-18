"use strict";

const crypto = require("node:crypto");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { HttpsError, onCall } = require("firebase-functions/v2/https");

initializeApp();

const auth = getAuth();
const db = getFirestore();
const REGION = "us-central1";
const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const INVITE_CODES = Array.from(
  { length: 26 },
  (_, index) => `2060${String.fromCharCode(65 + index)}`
);

function hashInviteToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

exports.createDoctorInvite = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in as an administrator.");
  }
  if (request.auth.token.doctor !== true || request.auth.token.doctorAdmin !== true) {
    throw new HttpsError("permission-denied", "Only a doctor administrator can invite doctors.");
  }

  const email = normalizeEmail(request.data?.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpsError("invalid-argument", "Enter a valid doctor email address.");
  }

  const now = Date.now();
  const expiresAt = Timestamp.fromMillis(now + INVITE_LIFETIME_MS);
  for (const token of INVITE_CODES) {
    const inviteRef = db.collection("doctorInvites").doc(hashInviteToken(token));
    const assigned = await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(inviteRef);
      if (snapshot.exists) {
        const current = snapshot.data();
        if (current.usedBy) return false;
        if (current.expiresAt?.toMillis() > now) return false;
      }

      transaction.set(inviteRef, {
        email,
        createdBy: request.auth.uid,
        createdAt: Timestamp.now(),
        expiresAt,
        usedBy: null,
        usedAt: null,
      });
      return true;
    });

    if (assigned) {
      return { token, email, expiresAt: expiresAt.toDate().toISOString() };
    }
  }

  throw new HttpsError(
    "resource-exhausted",
    "All 26 doctor activation codes have already been used."
  );
});

exports.redeemDoctorInvite = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Create or sign in to a doctor account first.");
  }

  const token = typeof request.data?.token === "string"
    ? request.data.token.trim()
    : "";
  if (!/^2060[A-Z]$/.test(token)) {
    throw new HttpsError("invalid-argument", "The invitation link is invalid.");
  }

  const user = await auth.getUser(request.auth.uid);
  if (!user.emailVerified) {
    throw new HttpsError(
      "failed-precondition",
      "Verify your invited email address before activating the doctor account."
    );
  }
  const email = normalizeEmail(user.email);
  const displayName = (
    typeof request.data?.displayName === "string"
      ? request.data.displayName.trim()
      : user.displayName || email.split("@")[0]
  ).slice(0, 120);
  const specialty = typeof request.data?.specialty === "string"
    ? request.data.specialty.trim().slice(0, 120)
    : "Support Doctor";

  if (!email || !displayName || !specialty) {
    throw new HttpsError("invalid-argument", "Name, email, and specialty are required.");
  }

  const inviteRef = db.collection("doctorInvites").doc(hashInviteToken(token));
  await db.runTransaction(async (transaction) => {
    const inviteSnapshot = await transaction.get(inviteRef);
    if (!inviteSnapshot.exists) {
      throw new HttpsError("not-found", "This invitation is invalid or has expired.");
    }

    const invite = inviteSnapshot.data();
    if (invite.email !== email) {
      throw new HttpsError("permission-denied", "This invitation was issued to a different email.");
    }
    if (invite.expiresAt.toMillis() <= Date.now()) {
      throw new HttpsError("deadline-exceeded", "This invitation has expired.");
    }
    if (invite.usedBy && invite.usedBy !== request.auth.uid) {
      throw new HttpsError("already-exists", "This invitation has already been used.");
    }
    if (!invite.usedBy) {
      transaction.update(inviteRef, {
        usedBy: request.auth.uid,
        usedAt: Timestamp.now(),
      });
    }
  });

  const existingUser = await auth.getUser(request.auth.uid);
  await auth.setCustomUserClaims(request.auth.uid, {
    ...existingUser.customClaims,
    doctor: true,
  });
  const doctorRef = db.collection("doctors").doc(request.auth.uid);
  const existingDoctor = await doctorRef.get();
  await doctorRef.set({
    uid: request.auth.uid,
    email,
    displayName,
    specialty,
    active: true,
    createdAt: existingDoctor.data()?.createdAt || Timestamp.now(),
    updatedAt: Timestamp.now(),
  }, { merge: true });

  return { success: true };
});
