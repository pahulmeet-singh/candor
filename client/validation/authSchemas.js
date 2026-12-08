import { z } from 'zod';

// Client-side validation gives instant feedback. The server re-validates the same rules: never trust the client.
const email = z.string().trim().min(1, 'Enter your email.').email('Enter a valid email address.');

const role = z.enum(['user', 'admin']);
const name = z.string().trim().min(2, 'Name must be at least 2 characters.').max(60, 'Name must be at most 60 characters.');
const targetRole = z.string().trim().max(80, 'Keep it under 80 characters.').optional();
const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/\d/, 'Include at least one number.');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
  role,
});

export const registerSchema = z
  .object({
    name,
    email,
    targetRole,
    password: newPassword,
    confirmPassword: z.string().min(1, 'Re-enter your password.'),
    role,
    adminCode: z.string().trim().optional(),
  })
  .refine((values) => values.password === values.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' })
  .refine((values) => values.role !== 'admin' || Boolean(values.adminCode), { path: ['adminCode'], message: 'Enter the admin access code.' });

// Profile page. currentPassword is asked for only when the email is being changed (the page shows the field then).
export const profileSchema = z.object({ name, email, targetRole, currentPassword: z.string().optional() });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword,
    confirmPassword: z.string().min(1, 'Re-enter your new password.'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' })
  .refine((values) => values.newPassword !== values.currentPassword, { path: ['newPassword'], message: 'Choose a password different from your current one.' });
