export interface ChatKeyPair {
  publicKey: string;
  privateKey: string;
}

export interface PrivateKeyEnvelope {
  salt: string;
  iv: string;
  ciphertext: string;
}

export const chatCryptoVersion: 1;
export function bytesToHex(bytes: Uint8Array): string;
export function hexToBytes(hex: string): Uint8Array;
export function isEncryptedChatMessage(value: unknown): value is string;
export function getWebRandomBytes(length: number): Promise<Uint8Array>;
export function generateChatKeyPair(
  getRandomBytes: (length: number) => Promise<Uint8Array>,
): Promise<ChatKeyPair>;
export function chatKeyPairFromPrivateKey(privateKey: string): ChatKeyPair;
export function encryptChatMessage(
  plaintext: string,
  recipientPublicKey: string,
  senderKeyPair: ChatKeyPair,
  getRandomBytes: (length: number) => Promise<Uint8Array>,
): Promise<string>;
export function decryptChatMessage(
  encryptedMessage: string,
  expectedSenderPublicKey: string,
  peerPublicKey: string,
  recipientPrivateKey: string,
): string;
export function encryptPrivateKeyForPassword(
  privateKey: string,
  password: string,
): Promise<PrivateKeyEnvelope>;
export function decryptPrivateKeyWithPassword(
  envelope: PrivateKeyEnvelope,
  password: string,
): Promise<ChatKeyPair>;
