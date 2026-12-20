import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const PRIVATE_KEY_PREFIX = "sikio.chat.private.";
const RECOVERY_ACK_PREFIX = "sikio.chat.recovery.saved.";

function getBrowserStore(): Storage {
  if (typeof window === "undefined") {
    throw new Error("Chat encryption storage is unavailable in this browser.");
  }
  return window.sessionStorage;
}

function getPrivateKeyStorageName(userId: string): string {
  return `${PRIVATE_KEY_PREFIX}${userId}`;
}

function getRecoveryAckStorageName(userId: string): string {
  return `${RECOVERY_ACK_PREFIX}${userId}`;
}

export async function getChatPrivateKey(userId: string): Promise<string | null> {
  const key = getPrivateKeyStorageName(userId);
  return Platform.OS === "web"
    ? getBrowserStore().getItem(key)
    : SecureStore.getItemAsync(key);
}

export async function storeChatPrivateKey(
  userId: string,
  privateKey: string,
): Promise<void> {
  const key = getPrivateKeyStorageName(userId);
  if (Platform.OS === "web") {
    getBrowserStore().setItem(key, privateKey);
    return;
  }
  await SecureStore.setItemAsync(key, privateKey);
}

export async function isChatRecoveryKeySaved(userId: string): Promise<boolean> {
  const key = getRecoveryAckStorageName(userId);
  const value =
    Platform.OS === "web"
      ? getBrowserStore().getItem(key)
      : await SecureStore.getItemAsync(key);
  return value === "true";
}

export async function markChatRecoveryKeySaved(userId: string): Promise<void> {
  const key = getRecoveryAckStorageName(userId);
  if (Platform.OS === "web") {
    getBrowserStore().setItem(key, "true");
    return;
  }
  await SecureStore.setItemAsync(key, "true");
}

export async function getChatRandomBytes(length: number): Promise<Uint8Array> {
  return Crypto.getRandomBytesAsync(length);
}
