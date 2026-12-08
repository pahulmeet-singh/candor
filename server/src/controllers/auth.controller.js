import crypto, { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { ApiError } from '../utils/ApiError.js';
import { unwrap } from '../utils/db.js';
import { clearAuthCookie, setAuthCookie, signToken } from '../utils/jwt.js';
import { removeAvatar as removeAvatarFile, uploadAvatar as storeAvatarFile } from '../services/storage.service.js';
import { toUser } from '../utils/serialize.js';

const BCRYPT_ROUNDS = 10;
// Compared against when the email is unknown so a missing account takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

// Constant-time comparison of the admin sign-up code (hashing first makes both sides the same length).
const sameSecret = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

export async function register(req, res) {
  const { name, email, password, targetRole, role, adminCode } = req.valid.body;
  if (role === 'admin') {
    if (!env.ADMIN_SIGNUP_CODE) throw new ApiError(403, 'Admin sign-up is turned off. Ask an existing admin to give your account admin access.');
    if (!adminCode || !sameSecret(adminCode, env.ADMIN_SIGNUP_CODE)) {
      throw new ApiError(422, 'Please check the highlighted fields.', { adminCode: 'That admin access code is not correct.' });
    }
  }
  const user = unwrap(
    await supabase
      .from('users')
      .insert({
        name,
        email,
        password_hash: await bcrypt.hash(password, BCRYPT_ROUNDS),
        target_role: targetRole || null,
        ...(role === 'admin' && { role: 'admin' }), // normal users get the column default ('user')
      })
      .select()
      .single(),
    { conflict: 'An account with this email already exists.' },
  );
  setAuthCookie(res, signToken(user));
  res.status(201).json({ user: toUser(user) });
}

export async function login(req, res) {
  const { email, password, role } = req.valid.body;
  const user = unwrap(await supabase.from('users').select().eq('email', email).maybeSingle());
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) throw new ApiError(401, 'Incorrect email or password.');
  // Checked only after the password, so the role picker cannot be used to discover which emails are admins.
  if (role === 'admin' && user.role !== 'admin') {
    throw new ApiError(403, 'This account does not have admin access. Choose "User" to sign in.');
  }
  setAuthCookie(res, signToken(user));
  res.json({ user: toUser(user) });
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.status(204).end();
}

// GET /api/auth/me: "who am I?". Signed out is a normal answer ({ user: null }), not an error, so the browser
// console stays clean on every first visit. Any other endpoint answers 401 when you are not signed in.
export async function me(req, res) {
  if (!req.user) return res.json({ user: null });
  const user = unwrap(await supabase.from('users').select().eq('id', req.user.id).maybeSingle());
  if (!user) {
    clearAuthCookie(res); // the account was deleted while a token was still valid
    return res.json({ user: null });
  }
  res.json({ user: toUser(user) });
}

const findUser = async (id) => {
  const user = unwrap(await supabase.from('users').select().eq('id', id).maybeSingle());
  if (!user) throw new ApiError(401, 'Your account no longer exists. Please sign in again.');
  return user;
};

// PATCH /api/auth/me  { name, email, targetRole, currentPassword? }: the Profile page's "Save changes".
// Changing the email needs the current password, because the email is what you sign in with.
export async function updateProfile(req, res) {
  const { name, email, targetRole, currentPassword } = req.valid.body;
  const user = await findUser(req.user.id);
  const emailChanged = email !== user.email.toLowerCase();

  if (emailChanged) {
    if (!user.password_hash) {
      throw new ApiError(422, 'Please check the highlighted fields.', { email: 'This account signs in with Google, so its email comes from Google and cannot be changed here.' });
    }
    if (!currentPassword) {
      throw new ApiError(422, 'Please check the highlighted fields.', { currentPassword: 'Enter your current password to change your email.' });
    }
    if (!(await bcrypt.compare(currentPassword, user.password_hash))) {
      throw new ApiError(422, 'Please check the highlighted fields.', { currentPassword: 'That password is not correct.' });
    }
    const taken = unwrap(await supabase.from('users').select('id').eq('email', email).neq('id', user.id).limit(1));
    if (taken.length) throw new ApiError(409, 'Please check the highlighted fields.', { email: 'An account with this email already exists.' });
  }

  const updated = unwrap(
    await supabase
      .from('users')
      .update({ name, email: emailChanged ? email : user.email, target_role: targetRole || null })
      .eq('id', user.id)
      .select()
      .single(),
    { conflict: 'An account with this email already exists.' },
  );
  // The token carries the email, so issue a fresh one when it changes.
  if (emailChanged) setAuthCookie(res, signToken(updated));
  res.json({ user: toUser(updated) });
}

// PUT /api/auth/password  { currentPassword, newPassword }
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.valid.body;
  const user = await findUser(req.user.id);
  if (!user.password_hash) {
    throw new ApiError(422, 'This account signs in with Google, so it has no password to change.');
  }
  if (!(await bcrypt.compare(currentPassword, user.password_hash))) {
    throw new ApiError(422, 'Please check the highlighted fields.', { currentPassword: 'That password is not correct.' });
  }
  unwrap(await supabase.from('users').update({ password_hash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS) }).eq('id', user.id));
  res.status(204).end();
}

// ── Profile picture ──────────────────────────────────────────────────────────
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const uploadedPath = (value) => (value?.startsWith('upload:') ? value.slice(7) : null);

// Saves the new choice, then deletes the previously uploaded photo (if any) so Storage does not fill up.
async function saveAvatar(userId, value) {
  const oldPath = uploadedPath((await findUser(userId)).avatar);
  const { data, error } = await supabase.from('users').update({ avatar: value }).eq('id', userId).select().single();
  if (error?.code === '42703' || error?.code === 'PGRST204') {
    // The column does not exist yet: migration 002 was not run.
    console.error('[avatar] users.avatar is missing. Run server/db/migrations/002_profile_avatar.sql in the Supabase SQL editor.');
    throw new ApiError(503, 'Profile pictures are not set up on the server yet. Please try again later.');
  }
  const updated = unwrap({ data, error });
  if (oldPath && oldPath !== uploadedPath(value)) await removeAvatarFile(oldPath);
  return updated;
}

// PUT /api/auth/me/avatar  { preset }
export async function setPresetAvatar(req, res) {
  const updated = await saveAvatar(req.user.id, `preset:${req.valid.body.preset}`);
  res.json({ user: toUser(updated) });
}

// POST /api/auth/me/avatar  multipart "file" (JPG / PNG / WebP, up to 2 MB)
export async function uploadAvatar(req, res) {
  const path = `${req.user.id}/${randomUUID()}.${EXTENSIONS[req.file.mimetype]}`;
  await storeAvatarFile(path, req.file.buffer, req.file.mimetype);
  try {
    const updated = await saveAvatar(req.user.id, `upload:${path}`);
    res.status(201).json({ user: toUser(updated) });
  } catch (err) {
    await removeAvatarFile(path); // do not leave an orphan file behind
    throw err;
  }
}

// DELETE /api/auth/me/avatar: back to initials.
export async function removeAvatar(req, res) {
  const updated = await saveAvatar(req.user.id, null);
  res.json({ user: toUser(updated) });
}
