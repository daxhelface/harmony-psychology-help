import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import {
  decryptChatMessage,
  encryptChatMessage,
  generateChatKeyPair,
} from "../utils/chat-crypto.mjs";

const getRandomBytes = async (length) => new Uint8Array(randomBytes(length));

test("doctor and patient can decrypt encrypted messages", async () => {
  const patient = await generateChatKeyPair(getRandomBytes);
  const doctor = await generateChatKeyPair(getRandomBytes);
  const content = "Private message with unicode: habari 👋";
  const encrypted = await encryptChatMessage(
    content,
    doctor.publicKey,
    patient,
    getRandomBytes,
  );

  assert.notEqual(encrypted, content);
  assert.equal(
    decryptChatMessage(encrypted, patient.publicKey, patient.publicKey, doctor.privateKey),
    content,
  );
  assert.equal(
    decryptChatMessage(encrypted, patient.publicKey, doctor.publicKey, patient.privateKey),
    content,
  );
});

test("decryption rejects a message claiming a different sender key", async () => {
  const patient = await generateChatKeyPair(getRandomBytes);
  const doctor = await generateChatKeyPair(getRandomBytes);
  const attacker = await generateChatKeyPair(getRandomBytes);
  const encrypted = await encryptChatMessage(
    "hello",
    doctor.publicKey,
    patient,
    getRandomBytes,
  );

  assert.throws(
    () =>
      decryptChatMessage(encrypted, attacker.publicKey, patient.publicKey, doctor.privateKey),
    /sender encryption key does not match/,
  );
});
