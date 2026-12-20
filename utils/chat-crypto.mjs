import nacl from "tweetnacl";

export const chatCryptoVersion = 1;
const ENCRYPTED_MESSAGE_PREFIX = "e2ee:v1:";
const PBKDF2_ITERATIONS = 310000;

export function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0 || !/^[a-f0-9]*$/i.test(hex)) {
    throw new Error("Invalid hexadecimal data.");
  }
  return Uint8Array.from(
    hex.match(/.{2}/g) || [],
    (byte) => Number.parseInt(byte, 16),
  );
}

export function isEncryptedChatMessage(value) {
  return typeof value === "string" && value.startsWith(ENCRYPTED_MESSAGE_PREFIX);
}

export async function generateChatKeyPair(getRandomBytes) {
  const secretKey = await getRandomBytes(nacl.box.secretKeyLength);
  if (!(secretKey instanceof Uint8Array) || secretKey.length !== nacl.box.secretKeyLength) {
    throw new Error("A secure random key could not be generated.");
  }
  const pair = nacl.box.keyPair.fromSecretKey(secretKey);
  return {
    publicKey: bytesToHex(pair.publicKey),
    privateKey: bytesToHex(pair.secretKey),
  };
}

export function chatKeyPairFromPrivateKey(privateKey) {
  const secretKey = hexToBytes(privateKey);
  if (secretKey.length !== nacl.box.secretKeyLength) {
    throw new Error("The recovery key is invalid.");
  }
  const pair = nacl.box.keyPair.fromSecretKey(secretKey);
  return {
    publicKey: bytesToHex(pair.publicKey),
    privateKey: bytesToHex(pair.secretKey),
  };
}

export async function encryptChatMessage(
  plaintext,
  recipientPublicKey,
  senderKeyPair,
  getRandomBytes,
) {
  const recipientKey = hexToBytes(recipientPublicKey);
  const senderSecretKey = hexToBytes(senderKeyPair.privateKey);
  const nonce = await getRandomBytes(nacl.box.nonceLength);
  if (
    recipientKey.length !== nacl.box.publicKeyLength ||
    senderSecretKey.length !== nacl.box.secretKeyLength ||
    !(nonce instanceof Uint8Array) ||
    nonce.length !== nacl.box.nonceLength
  ) {
    throw new Error("A valid encryption key could not be loaded.");
  }

  const ciphertext = nacl.box(
    new TextEncoder().encode(plaintext),
    nonce,
    recipientKey,
    senderSecretKey,
  );
  return [
    "e2ee",
    "v1",
    senderKeyPair.publicKey,
    bytesToHex(nonce),
    bytesToHex(ciphertext),
  ].join(":");
}

export function decryptChatMessage(
  encryptedMessage,
  expectedSenderPublicKey,
  peerPublicKey,
  recipientPrivateKey,
) {
  if (!isEncryptedChatMessage(encryptedMessage)) {
    throw new Error("This message uses an unsupported encryption format.");
  }
  const [, , senderPublicKey, nonceHex, ciphertextHex] = encryptedMessage.split(":");
  if (senderPublicKey !== expectedSenderPublicKey) {
    throw new Error("The message sender encryption key does not match.");
  }

  const nonce = hexToBytes(nonceHex);
  const ciphertext = hexToBytes(ciphertextHex);
  const opened = nacl.box.open(
    ciphertext,
    nonce,
    hexToBytes(peerPublicKey),
    hexToBytes(recipientPrivateKey),
  );
  if (!opened) throw new Error("Unable to decrypt this message.");
  return new TextDecoder().decode(opened);
}

function getWebCrypto() {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error("Secure browser encryption is unavailable. Use HTTPS or localhost.");
  }
  return globalThis.crypto;
}

export async function getWebRandomBytes(length) {
  return getWebCrypto().getRandomValues(new Uint8Array(length));
}

async function deriveWrappingKey(password, salt) {
  const webCrypto = getWebCrypto();
  const material = await webCrypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return webCrypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptPrivateKeyForPassword(privateKey, password) {
  if (typeof password !== "string" || password.length < 8) {
    throw new Error("Enter your account password to protect the encryption key.");
  }
  const webCrypto = getWebCrypto();
  const salt = webCrypto.getRandomValues(new Uint8Array(16));
  const iv = webCrypto.getRandomValues(new Uint8Array(12));
  const wrappingKey = await deriveWrappingKey(password, salt);
  const ciphertext = await webCrypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    wrappingKey,
    hexToBytes(privateKey),
  );
  return {
    salt: bytesToHex(salt),
    iv: bytesToHex(iv),
    ciphertext: bytesToHex(new Uint8Array(ciphertext)),
  };
}

export async function decryptPrivateKeyWithPassword(envelope, password) {
  const webCrypto = getWebCrypto();
  try {
    const wrappingKey = await deriveWrappingKey(password, hexToBytes(envelope.salt));
    const plaintext = await webCrypto.subtle.decrypt(
      { name: "AES-GCM", iv: hexToBytes(envelope.iv) },
      wrappingKey,
      hexToBytes(envelope.ciphertext),
    );
    const privateKey = bytesToHex(new Uint8Array(plaintext));
    return chatKeyPairFromPrivateKey(privateKey);
  } catch {
    throw new Error("Could not unlock the encryption key. Check your password or recovery key.");
  }
}
