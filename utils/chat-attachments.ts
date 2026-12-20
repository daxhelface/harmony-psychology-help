import { getSupabaseClient } from "@/supabaseClient";

export type ChatMediaType = "image" | "audio";

const CHAT_ATTACHMENT_BUCKET = "chat-attachments";
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MIME_TYPES: Record<string, string> = {
  aac: "audio/aac",
  "3gp": "audio/3gpp",
  heic: "image/heic",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  mp4: "audio/mp4",
  ogg: "audio/ogg",
  png: "image/png",
  webm: "audio/webm",
  webp: "image/webp",
};

function getExtension(uri: string): string {
  return (
    uri
      .split(/[?#]/, 1)[0]
      .split(".")
      .pop()
      ?.toLowerCase() || ""
  );
}

export async function uploadChatAttachment(
  userId: string,
  uri: string,
  mediaType: ChatMediaType,
  mimeType?: string | null,
): Promise<string> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error("Could not read the selected chat attachment.");
  }

  const file = await response.arrayBuffer();
  if (file.byteLength === 0 || file.byteLength > MAX_ATTACHMENT_BYTES) {
    throw new Error("Chat attachments must be between 1 byte and 10 MB.");
  }

  const extension = getExtension(uri);
  const reportedType =
    mimeType?.split(";")[0] ||
    response.headers.get("content-type")?.split(";")[0];
  const contentType =
    reportedType?.startsWith(`${mediaType}/`)
      ? reportedType
      : MIME_TYPES[extension];
  if (!contentType || !contentType.startsWith(`${mediaType}/`)) {
    throw new Error(`Unsupported ${mediaType} attachment format.`);
  }

  const suffix = extension || contentType.split("/")[1];
  const path = `${userId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.${suffix}`;
  const { data, error } = await getSupabaseClient()
    .storage.from(CHAT_ATTACHMENT_BUCKET)
    .upload(path, file, {
      contentType,
      cacheControl: "3600",
      upsert: false,
    });
  if (error) throw error;
  return data.path;
}

export async function removeChatAttachment(path: string): Promise<void> {
  const { data, error } = await getSupabaseClient()
    .storage.from(CHAT_ATTACHMENT_BUCKET)
    .remove([path]);
  if (error) throw error;
  if (!data?.length) {
    throw new Error("The chat attachment was not removed from storage.");
  }
}

export async function createChatAttachmentUrl(
  path: string,
  expiresInSeconds = 60 * 60,
): Promise<string> {
  const { data, error } = await getSupabaseClient()
    .storage.from(CHAT_ATTACHMENT_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error) throw error;
  return data.signedUrl;
}
