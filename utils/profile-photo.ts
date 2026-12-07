import { getSupabaseClient } from "@/supabaseClient";

const PROFILE_PHOTO_BUCKET = "profile-photos";

export async function uploadProfilePhoto(
  userId: string,
  localUri: string,
): Promise<string> {
  const response = await fetch(localUri);
  if (!response.ok) {
    throw new Error("Could not read the selected profile photo.");
  }
  const image = await response.arrayBuffer();
  if (image.byteLength > 5 * 1024 * 1024) {
    throw new Error("Profile photos must be 5 MB or smaller.");
  }
  const extensionFromUri = localUri
    .split(/[?#]/, 1)[0]
    .split(".")
    .pop()
    ?.toLowerCase();
  const allowedTypes: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    heic: "image/heic",
  };
  const contentType =
    allowedTypes[response.headers.get("content-type")?.split(";")[0] ?? ""] ||
    allowedTypes[extensionFromUri ?? ""] ||
    "image/jpeg";
  const extension = contentType.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
  const filePath = `${userId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.${extension}`;
  const { data, error } = await getSupabaseClient()
    .storage.from(PROFILE_PHOTO_BUCKET)
    .upload(filePath, image, { contentType, upsert: false });
  if (error) throw error;
  return data.path;
}
