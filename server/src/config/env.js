import 'dotenv/config';
import { z } from 'zod';

// Env vars arrive as strings. Parse and validate once at boot so a typo fails fast, with a clear message.
const flag = (fallback) => z.string().default(fallback).transform((v) => v === 'true');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    SUPABASE_URL: z.string().url('must be your Supabase project URL'),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20, 'is missing (Supabase → Project Settings → API)'),
    SUPABASE_RESUME_BUCKET: z.string().min(3).default('resumes'),

    JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
    JWT_EXPIRES_IN: z.string().default('7d'),
    COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),

    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().min(3).default('gemini-3.5-flash-lite'),
    // Used when the main model is busy (503), out of quota (429) or unknown. Empty = no fallback.
    GEMINI_FALLBACK_MODEL: z.string().default('gemini-3.8-flash'),
    GEMINI_API: z.enum(['interactions', 'generateContent']).default('interactions'),
    GEMINI_MOCK: flag('false'),

    SLOT_TZ: z.string().default('Asia/Kolkata'),
    SLOT_START_HOUR: z.coerce.number().int().min(0).max(23).default(0),
    SLOT_END_HOUR: z.coerce.number().int().min(1).max(24).default(24),
    SLOT_MINUTES: z.coerce.number().int().min(15).max(180).default(60),
    SLOT_DAYS_AHEAD: z.coerce.number().int().min(1).max(60).default(14),
    SLOT_LEAD_MINUTES: z.coerce.number().int().min(0).default(30),
    // Joining rules for a booked session: it can be started from the slot time until SESSION_JOIN_MINUTES later.
    // After that it is "missed" and the student books a new slot. Always enforced.
    SESSION_JOIN_MINUTES: z.coerce.number().int().min(5).max(120).default(20),
    // Testing only: lets any booked session start at any time (used by the smoke script). Never turn on for real use.
    ALLOW_ANYTIME_START: flag('false'),
    // Presentation / demo accounts only: comma-separated emails whose booked sessions can be started EARLY, at any
    // time before the slot. Expiry is the same for everyone: not started within SESSION_JOIN_MINUTES after the slot
    // → cancelled. (ANYTIME_START_EMAILS is the old name and still works.)
    EARLY_START_EMAILS: z
      .string()
      .default('')
      .transform((v) => v.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)),
    SESSION_MINUTES: z.coerce.number().int().min(10).max(120).default(45),
    QUESTIONS_PER_SESSION: z.coerce.number().int().min(1).max(10).default(5),

    // Razorpay: every slot costs SLOT_FEE_RUPEES. PAYMENTS_ENABLED=false books for free (old behaviour, handy for smoke tests).
    PAYMENTS_ENABLED: flag('true'),
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    RAZORPAY_API_URL: z.string().url().default('https://api.razorpay.com/v1'),
    SLOT_FEE_RUPEES: z.coerce.number().int().min(1).max(100000).default(20),

    // Admin portal: anyone who knows this code can create an admin account from the sign-up page.
    // Leave it empty to turn admin sign-up off (then promote users with SQL, see db/migrations/001_payments_admin.sql).
    ADMIN_SIGNUP_CODE: z.string().optional(),

    // "Continue with Google": an OAuth client from Google Cloud Console → APIs & Services → Credentials.
    // Leave both empty to turn Google sign-in off (the button then shows "not set up").
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    // Must match an "Authorized redirect URI" on that client exactly. Defaults to <first CLIENT_ORIGIN>/api/auth/google/callback,
    // which goes through the Vite proxy in development.
    GOOGLE_REDIRECT_URI: z.string().url().optional(),
  })
  .superRefine((cfg, ctx) => {
    if (!cfg.GEMINI_MOCK && !cfg.GEMINI_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['GEMINI_API_KEY'],
        message: 'is missing. Add a key from Google AI Studio, or set GEMINI_MOCK=true to use offline fixtures',
      });
    }
    if (cfg.PAYMENTS_ENABLED) {
      for (const key of ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET']) {
        if (!cfg[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: 'is missing. Copy it from Razorpay Dashboard → Account & Settings → API Keys (use Test Mode keys while developing), or set PAYMENTS_ENABLED=false',
          });
        }
      }
    }
    if (cfg.ADMIN_SIGNUP_CODE && cfg.ADMIN_SIGNUP_CODE.length < 6) {
      ctx.addIssue({ code: 'custom', path: ['ADMIN_SIGNUP_CODE'], message: 'must be at least 6 characters (or leave it empty)' });
    }
    if (Boolean(cfg.GOOGLE_CLIENT_ID) !== Boolean(cfg.GOOGLE_CLIENT_SECRET)) {
      ctx.addIssue({ code: 'custom', path: ['GOOGLE_CLIENT_SECRET'], message: 'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together (or both left empty)' });
    }
    if (cfg.SLOT_END_HOUR <= cfg.SLOT_START_HOUR) {
      ctx.addIssue({ code: 'custom', path: ['SLOT_END_HOUR'], message: 'must be later than SLOT_START_HOUR' });
    }
  });

const parsed = schema.safeParse({ EARLY_START_EMAILS: process.env.ANYTIME_START_EMAILS, ...process.env });

if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`\nInvalid server configuration:\n${lines}\n\nCopy server/.env.example to server/.env and fill it in.\n`);
  process.exit(1);
}

export const env = Object.freeze(parsed.data);
