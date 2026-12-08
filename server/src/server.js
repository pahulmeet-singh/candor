import app from './app.js';
import { env } from './config/env.js';
import { supabase } from './config/supabase.js';
import { ensureAvatarBucket, ensureBucket } from './services/storage.service.js';
import { isGoogleEnabled, redirectUri } from './services/google.service.js';
import { startLifecycleSweep } from './services/lifecycle.service.js';
import { detectCancelReason } from './services/interview.service.js';

// A friendly boot-time check: tells you immediately if the keys are wrong or schema.sql was not run.
async function checkSupabase() {
  const { error } = await supabase.from('users').select('id', { count: 'exact', head: true });
  if (error) {
    console.warn(`[warn] Supabase check failed (${error.code ?? 'no code'}): ${error.message}`);
    console.warn('       Check SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY, and run server/db/schema.sql in the SQL editor.');
    return;
  }
  console.log('[ok]   Supabase reachable, tables found');
  const { error: migrationError } = await supabase.from('payments').select('id', { count: 'exact', head: true });
  if (migrationError) {
    console.warn('[warn] The payments / admin tables are missing. Run server/db/migrations/001_payments_admin.sql in the Supabase SQL editor.');
  } else {
    console.log('[ok]   Payments and admin tables found');
  }
  const { error: avatarError } = await supabase.from('users').select('avatar', { head: true });
  if (avatarError) {
    console.warn('[warn] users.avatar is missing, so profile pictures cannot be saved. Run server/db/migrations/002_profile_avatar.sql in the Supabase SQL editor.');
  } else {
    console.log('[ok]   Profile picture column found');
  }
  if (await detectCancelReason()) console.log('[ok]   Cancel reason column found');
  else console.warn('[warn] interviews.cancel_reason is missing, so the app cannot say why a session was cancelled. Run server/db/migrations/004_cancel_reason.sql in the Supabase SQL editor.');
  if (isGoogleEnabled()) {
    const { error: googleError } = await supabase.from('users').select('google_sub', { head: true });
    if (googleError) console.warn('[warn] users.google_sub is missing, so "Continue with Google" cannot work yet. Run server/db/migrations/003_google_sign_in.sql in the Supabase SQL editor.');
    else console.log(`[ok]   Google sign-in ready (redirect URI: ${redirectUri()})`);
  } else {
    console.log('[note] Google sign-in is off. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env to turn it on.');
  }
  try {
    await ensureAvatarBucket();
    console.log('[ok]   Storage bucket "avatars" ready');
  } catch (err) {
    console.warn(`[warn] Could not prepare the avatars bucket: ${err.message}`);
  }
  try {
    await ensureBucket();
    console.log(`[ok]   Storage bucket "${env.SUPABASE_RESUME_BUCKET}" ready`);
  } catch (err) {
    console.warn(`[warn] Could not prepare the storage bucket: ${err.message}`);
  }
}

// Express 5 hands listen errors (like a busy port) to this callback instead of crashing, so check for them first.
const server = app.listen(env.PORT, (err) => {
  if (err) {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n[error] Port ${env.PORT} is already in use, so the API could not start.`);
      console.error('        Another copy of the API is probably still running (check other Terminal windows),');
      console.error(`        or, on a Mac, AirPlay Receiver is using port 5000. Free it with:  lsof -ti:${env.PORT} | xargs kill -9`);
      console.error('        Or set a different PORT in server/.env.\n');
    } else {
      console.error(`\n[error] The API could not start: ${err.message}\n`);
    }
    process.exit(1);
  }
  if (process.env.SLOT_ENFORCE_WINDOW !== undefined) {
    console.log('[note] SLOT_ENFORCE_WINDOW is no longer used and can be deleted from server/.env: sessions now always open at the slot time.');
  }
  if (env.ALLOW_ANYTIME_START) console.warn('[warn] ALLOW_ANYTIME_START=true: sessions can be started at any time. Turn it off for real use.');
  else console.log(`[ok]   Sessions open at the slot time and close ${env.SESSION_JOIN_MINUTES} minutes later`);
  if (env.EARLY_START_EMAILS.length) console.log(`[note] Demo accounts that can start future sessions early: ${env.EARLY_START_EMAILS.join(', ')}`);
  const ai = env.GEMINI_MOCK ? 'mock fixtures' : `${env.GEMINI_MODEL} via ${env.GEMINI_API}`;
  const pay = env.PAYMENTS_ENABLED ? `Razorpay ₹${env.SLOT_FEE_RUPEES}/slot${env.RAZORPAY_KEY_ID?.startsWith('rzp_test_') ? ' (test mode)' : ''}` : 'off (free booking)';
  console.log(`API listening on http://localhost:${env.PORT}  (${env.NODE_ENV}, AI: ${ai}, payments: ${pay})`);
  checkSupabase().then(() => {
    startLifecycleSweep();
    console.log('[ok]   Finished and missed sessions are tidied up every minute');
  });
});

function shutdown(signal) {
  console.log(`\n${signal} received, closing server`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
