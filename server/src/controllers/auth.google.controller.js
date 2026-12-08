import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { unwrap } from '../utils/db.js';
import { setAuthCookie, signToken } from '../utils/jwt.js';
import * as google from '../services/google.service.js';

// GET /api/auth/google            → sends the browser to Google's account picker
// GET /api/auth/google/callback   → Google sends it back here; we check everything, then set the usual session cookie
// Both are full-page navigations (not fetch calls), so every outcome is a redirect back to the web app, never JSON.

const ATTEMPT_COOKIE = 'mockroom_google';
const ATTEMPT_PATH = '/api/auth/google';
const ATTEMPT_MINUTES = 10;
// Its own signing key, derived from JWT_SECRET, so an attempt cookie can never pass as a session token or the reverse.
const attemptKey = crypto.createHmac('sha256', env.JWT_SECRET).update('google-oauth-attempt').digest();

const attemptCookie = () => ({
  httpOnly: true,
  sameSite: 'lax', // must be sent on Google's top-level redirect back to us, whatever COOKIE_SAMESITE is
  secure: env.NODE_ENV === 'production' || env.COOKIE_SAMESITE === 'none',
  path: ATTEMPT_PATH,
});

// Only same-site paths like "/book": never "//evil.com" or "https://...", so this cannot become an open redirect.
const safeNext = (value) => (typeof value === 'string' && /^\/(?![/\\])[^\s\\]*$/.test(value) && value.length <= 200 ? value : '/');

const toApp = (res, path) => res.redirect(302, `${google.clientOrigin()}${path}`);
const fail = (res, reason) => toApp(res, `/login?error=${encodeURIComponent(reason)}`);

export function start(req, res) {
  if (!google.isGoogleEnabled()) return fail(res, 'google_unavailable');
  const attempt = google.createAttempt();
  const sealed = jwt.sign({ state: attempt.state, nonce: attempt.nonce, verifier: attempt.verifier, next: safeNext(req.query.next) }, attemptKey, {
    expiresIn: `${ATTEMPT_MINUTES}m`,
  });
  res.cookie(ATTEMPT_COOKIE, sealed, { ...attemptCookie(), maxAge: ATTEMPT_MINUTES * 60_000 });
  res.set('Cache-Control', 'no-store');
  res.redirect(302, google.authorizationUrl(attempt));
}

const missingColumn = (error) => error?.code === '42703' || error?.code === 'PGRST204';

class SetupError extends Error {}

// Finds the account for this Google identity (by Google's permanent id), or creates a new one with no password.
// An existing account with the same email is NOT linked automatically: sign-up never verifies emails, so anyone could
// have registered that address with a password first and would then share the account. Returns null in that case.
async function findOrCreateUser({ sub, email, name }) {
  const bySub = await supabase.from('users').select().eq('google_sub', sub).maybeSingle();
  if (missingColumn(bySub.error)) throw new SetupError();
  const linked = unwrap(bySub);
  if (linked) return linked;

  const byEmail = unwrap(await supabase.from('users').select('id').eq('email', email).maybeSingle());
  if (byEmail) return null;

  const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 60);
  const { data, error } = await supabase
    .from('users')
    .insert({ name: cleanName.length >= 2 ? cleanName : email.split('@')[0].slice(0, 60).padEnd(2, '.'), email, password_hash: null, google_sub: sub })
    .select()
    .single();
  if (error?.code === '23502') throw new SetupError(); // password_hash is still NOT NULL: migration 003 was not run
  return unwrap({ data, error }, { conflict: 'An account with this email already exists.' });
}

export async function callback(req, res) {
  const sealed = req.cookies?.[ATTEMPT_COOKIE];
  res.clearCookie(ATTEMPT_COOKIE, attemptCookie()); // one attempt, one use
  res.set('Cache-Control', 'no-store');

  if (!google.isGoogleEnabled()) return fail(res, 'google_unavailable');
  if (req.query.error) return fail(res, req.query.error === 'access_denied' ? 'google_cancelled' : 'google_failed');

  let attempt;
  try {
    attempt = jwt.verify(sealed ?? '', attemptKey);
  } catch {
    return fail(res, 'google_expired'); // no cookie, tampered, or older than 10 minutes
  }
  const { code, state } = req.query;
  if (typeof code !== 'string' || !google.sameValue(state, attempt.state)) return fail(res, 'google_failed');

  try {
    const idToken = await google.exchangeCode(code, attempt.verifier);
    const profile = await google.verifyIdToken(idToken, attempt.nonce);
    const user = await findOrCreateUser(profile);
    if (!user) return fail(res, 'google_exists');
    setAuthCookie(res, signToken(user));
    return toApp(res, attempt.next);
  } catch (err) {
    if (err instanceof SetupError) {
      console.error('[google] users.google_sub is missing or password_hash is still required. Run server/db/migrations/003_google_sign_in.sql in the Supabase SQL editor.');
      return fail(res, 'google_unavailable');
    }
    if (err.code === 'unverified') return fail(res, 'google_unverified');
    console.error('[google] sign-in failed:', err.message);
    return fail(res, 'google_failed');
  }
}
