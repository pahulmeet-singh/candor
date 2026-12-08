import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { ApiError } from '../utils/ApiError.js';
import { MAX_RESUME_BYTES } from '../middleware/upload.js';
import { AVATAR_BUCKET, MAX_AVATAR_BYTES } from '../config/avatars.js';

const bucket = () => supabase.storage.from(env.SUPABASE_RESUME_BUCKET);

// Creates the private bucket on first boot so setup is one step shorter.
export async function ensureBucket() {
  const { data } = await supabase.storage.getBucket(env.SUPABASE_RESUME_BUCKET);
  if (data) return;
  const { error } = await supabase.storage.createBucket(env.SUPABASE_RESUME_BUCKET, {
    public: false,
    fileSizeLimit: MAX_RESUME_BYTES,
    allowedMimeTypes: ['application/pdf'],
  });
  if (error) throw error;
}

export async function uploadPdf(path, buffer) {
  const { error } = await bucket().upload(path, buffer, { contentType: 'application/pdf', upsert: false });
  if (error) {
    console.error('[storage] upload failed:', error.message);
    throw new ApiError(502, 'The file could not be stored. Please try again.');
  }
}

// The bucket is private: files are only reachable through short-lived signed URLs we hand out per request.
export async function createDownloadUrl(path, seconds = 60) {
  const { data, error } = await bucket().createSignedUrl(path, seconds);
  if (error) {
    console.error('[storage] signed url failed:', error.message);
    throw new ApiError(502, 'Could not create a download link.');
  }
  return data.signedUrl;
}

export async function removeFile(path) {
  const { error } = await bucket().remove([path]);
  if (error) console.error('[storage] remove failed:', error.message);
}

// ── Profile pictures ─────────────────────────────────────────────────────────
// A PUBLIC bucket: the picture shows on every page, so a stable URL beats signed links that expire. File names are
// random UUIDs, so a picture can only be found by someone who was shown it.
const avatars = () => supabase.storage.from(AVATAR_BUCKET);

export async function ensureAvatarBucket() {
  const { data } = await supabase.storage.getBucket(AVATAR_BUCKET);
  if (data) return;
  const { error } = await supabase.storage.createBucket(AVATAR_BUCKET, {
    public: true,
    fileSizeLimit: MAX_AVATAR_BYTES,
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  });
  if (error) throw error;
}

export async function uploadAvatar(path, buffer, contentType) {
  const { error } = await avatars().upload(path, buffer, { contentType, upsert: false, cacheControl: '31536000' });
  if (error) {
    console.error('[storage] avatar upload failed:', error.message);
    throw new ApiError(502, 'The picture could not be stored. Please try again.');
  }
}

export const avatarPublicUrl = (path) => avatars().getPublicUrl(path).data.publicUrl;

export async function removeAvatar(path) {
  const { error } = await avatars().remove([path]);
  if (error) console.error('[storage] avatar remove failed:', error.message);
}
