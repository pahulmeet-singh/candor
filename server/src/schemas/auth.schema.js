import { z } from 'zod';
import { PRESET_AVATAR_IDS } from '../config/avatars.js';

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254);

const name = z.string().trim().min(2, 'Name must be at least 2 characters.').max(60, 'Name must be at most 60 characters.');
const targetRole = z.string().trim().max(80, 'Keep it under 80 characters.').optional();
// bcrypt only reads the first 72 bytes, so longer passwords would be silently truncated.
const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/\d/, 'Include at least one number.');

export const registerSchema = z.object({
  name,
  email,
  password: newPassword,
  targetRole,
  // Role picked on the sign-up page. 'admin' also needs the secret ADMIN_SIGNUP_CODE from server/.env.
  role: z.enum(['user', 'admin']).default('user'),
  adminCode: z.string().trim().max(200).optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
  // Role picked on the sign-in page: signing in as 'admin' only works for admin accounts.
  role: z.enum(['user', 'admin']).default('user'),
});

// PATCH /api/auth/me (Profile page). currentPassword is only required when the email changes (checked in the controller).
export const updateProfileSchema = z.object({
  name,
  email,
  targetRole,
  currentPassword: z.string().max(200).optional(),
});

// PUT /api/auth/password (Profile page).
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(200),
    newPassword,
  })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ['newPassword'], message: 'Choose a password different from your current one.' });

// PUT /api/auth/me/avatar: pick one of the website's avatars.
export const presetAvatarSchema = z.object({ preset: z.enum(PRESET_AVATAR_IDS, 'Pick one of the avatars shown.') });
