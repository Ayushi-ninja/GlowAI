import type { SupabaseClient } from "@supabase/supabase-js";
import { getEnv } from "@/lib/env";

export const PROGRESS_PHOTOS_BUCKET = "progress-photos";
const SIGNED_URL_EXPIRY_SECONDS = 3600;

/** Strip unsafe characters from an uploaded filename. */
export function sanitizeFilename(filename: string): string {
  return filename.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/** Object path inside the progress-photos bucket: <userId>/<epochMs>-<filename> */
export function buildProgressPhotoPath(userId: string, filename: string): string {
  const safeFilename = sanitizeFilename(filename);
  return `${userId}/${Date.now()}-${safeFilename}`;
}

/**
 * Extract the storage object path from a stored photo_url value.
 * Supports new path-only records and legacy full S3/Supabase URLs.
 */
export function extractStoragePath(photoUrl: string): string {
  if (!photoUrl.startsWith("http")) {
    return photoUrl;
  }

  const supabaseMarker = `/storage/v1/object/public/${PROGRESS_PHOTOS_BUCKET}/`;
  const supabaseIdx = photoUrl.indexOf(supabaseMarker);
  if (supabaseIdx !== -1) {
    return photoUrl.substring(supabaseIdx + supabaseMarker.length);
  }

  const signedMarker = `/storage/v1/object/sign/${PROGRESS_PHOTOS_BUCKET}/`;
  const signedIdx = photoUrl.indexOf(signedMarker);
  if (signedIdx !== -1) {
    const remainder = photoUrl.substring(signedIdx + signedMarker.length);
    return remainder.split("?")[0];
  }

  const legacyS3Idx = photoUrl.indexOf("progress-photos/");
  if (legacyS3Idx !== -1) {
    return photoUrl.substring(legacyS3Idx + "progress-photos/".length);
  }

  return photoUrl;
}

/** Upload a progress photo to Supabase Storage. Returns the object path (stored in photo_url). */
export async function uploadProgressPhoto(
  supabase: SupabaseClient,
  userId: string,
  file: File
): Promise<string> {
  const path = buildProgressPhotoPath(userId, file.name);

  const { error } = await supabase.storage
    .from(PROGRESS_PHOTOS_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) throw error;
  return path;
}

/** Create a short-lived signed URL for a private progress photo. */
export async function signProgressPhotoUrl(
  supabase: SupabaseClient,
  photoUrl: string,
  expiresIn = SIGNED_URL_EXPIRY_SECONDS
): Promise<string> {
  const path = extractStoragePath(photoUrl);
  const { data, error } = await supabase.storage
    .from(PROGRESS_PHOTOS_BUCKET)
    .createSignedUrl(path, expiresIn);

  if (error || !data?.signedUrl) {
    return photoUrl;
  }

  return data.signedUrl;
}

/** Delete a progress photo object from Supabase Storage. */
export async function deleteProgressPhoto(
  supabase: SupabaseClient,
  photoUrl: string
): Promise<void> {
  const path = extractStoragePath(photoUrl);
  const { error } = await supabase.storage
    .from(PROGRESS_PHOTOS_BUCKET)
    .remove([path]);

  if (error) throw error;
}

/** Build a public storage URL (only valid if the bucket is public). */
export function buildPublicStorageUrl(path: string): string {
  const env = getEnv();
  return `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PROGRESS_PHOTOS_BUCKET}/${path}`;
}
