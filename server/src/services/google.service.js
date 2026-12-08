import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// "Continue with Google" with the OAuth 2.0 authorization-code flow, done entirely on the server:
//  - PKCE (S256) binds the code to this browser's sign-in attempt, so a stolen code is useless.
//  - `state` (kept in a signed HttpOnly cookie) stops login CSRF: Google's redirect is accepted only by
//    the browser that started it.
//  - `nonce` ties the ID token to that same attempt, so an old token cannot be replayed.
//  - The ID token's signature is checked against Google's published keys, plus issuer, audience and expiry.
// The client secret and every token stay on the server; the browser only ever gets our own session cookie.

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export const isGoogleEnabled = () => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export const clientOrigin = () => env.CLIENT_ORIGIN.split(',')[0].trim().replace(/\/$/, '');
export const redirectUri = () => env.GOOGLE_REDIRECT_URI ?? `${clientOrigin()}/api/auth/google/callback`;

const random = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

// A fresh set of one-time secrets for one sign-in attempt.
export function createAttempt() {
  const verifier = random(48);
  return {
    state: random(),
    nonce: random(),
    verifier,
    challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
  };
}

export function authorizationUrl({ state, nonce, challenge }) {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return `${AUTH_URL}?${params}`;
}

// Constant-time string comparison (hashing first makes both sides the same length).
export const sameValue = (a, b) =>
  typeof a === 'string' && typeof b === 'string' && crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

// ── Google's signing keys, cached for as long as Google says they are valid ──
let keyCache = { keys: new Map(), expiresAt: 0 };

async function fetchKeys() {
  const response = await fetch(JWKS_URL, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Google keys request failed (${response.status})`);
  const { keys } = await response.json();
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get('cache-control') ?? '')?.[1] ?? 3600);
  keyCache = {
    keys: new Map(keys.map((jwk) => [jwk.kid, crypto.createPublicKey({ key: jwk, format: 'jwk' })])),
    expiresAt: Date.now() + maxAge * 1000,
  };
}

async function signingKey(kid) {
  if (Date.now() >= keyCache.expiresAt || !keyCache.keys.has(kid)) await fetchKeys(); // also picks up rotated keys
  const key = keyCache.keys.get(kid);
  if (!key) throw new Error('ID token signed with an unknown key');
  return key;
}

// Swaps the one-time code for tokens. The verifier proves we are the party that started this attempt.
export async function exchangeCode(code, verifier) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri(),
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.id_token) throw new Error(`Google token exchange failed (${response.status} ${body.error ?? ''})`.trim());
  return body.id_token;
}

// Returns the verified Google profile, or throws.
export async function verifyIdToken(idToken, expectedNonce) {
  const decoded = jwt.decode(idToken, { complete: true });
  if (!decoded?.header?.kid) throw new Error('Malformed ID token');
  const claims = jwt.verify(idToken, await signingKey(decoded.header.kid), {
    algorithms: ['RS256'],
    audience: env.GOOGLE_CLIENT_ID,
    issuer: ISSUERS,
    clockTolerance: 30,
  });
  if (!sameValue(claims.nonce, expectedNonce)) throw new Error('ID token nonce does not match');
  if (!claims.sub || !claims.email) throw new Error('ID token has no account id or email');
  if (claims.email_verified !== true) {
    const err = new Error('Google email is not verified');
    err.code = 'unverified';
    throw err;
  }
  return { sub: claims.sub, email: claims.email.toLowerCase(), name: claims.name ?? '' };
}

// Test hook: lets unit tests plant keys instead of fetching Google's.
export const __setKeysForTest = (keys) => {
  keyCache = { keys: new Map(Object.entries(keys)), expiresAt: Date.now() + 3_600_000 };
};
