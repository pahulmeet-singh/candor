import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory "users" table with just the query-builder calls the Google flow uses.
const db = { users: [] };
function query(table) {
  const filters = [];
  let patch = null;
  let insert = null;
  const run = () => {
    if (insert) {
      const row = { id: `u${db[table].length + 1}`, role: 'user', created_at: '2026-12-01T00:00:00Z', ...insert };
      db[table].push(row);
      return { data: [row], error: null };
    }
    const rows = db[table].filter((r) => filters.every((f) => f(r)));
    if (patch) rows.forEach((r) => Object.assign(r, patch));
    return { data: rows, error: null };
  };
  const builder = {
    select: () => builder,
    insert: (row) => ((insert = row), builder),
    update: (p) => ((patch = p), builder),
    eq: (col, v) => (filters.push((r) => r[col] === v), builder),
    single: async () => ({ data: run().data[0], error: null }),
    maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
  };
  return builder;
}
vi.mock('../config/supabase.js', () => ({ supabase: { from: (table) => query(table) } }));
vi.mock('../services/storage.service.js', () => ({ avatarPublicUrl: (p) => p }));

const google = await import('../services/google.service.js');
const controller = await import('./auth.google.controller.js');
const { COOKIE_NAME, verifyToken } = await import('../utils/jwt.js');

const CLIENT_ID = 'test-client.apps.googleusercontent.com';
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const { privateKey: attackerKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });

function mockRes() {
  const res = { cookies: {}, cleared: [], headers: {} };
  res.cookie = (name, value, opts) => ((res.cookies[name] = { value, opts }), res);
  res.clearCookie = (name) => (res.cleared.push(name), res);
  res.set = (k, v) => ((res.headers[k] = v), res);
  res.redirect = (status, url) => ((res.status = status), (res.location = url), res);
  return res;
}

// Runs /google, then plays Google: returns what the callback needs.
function startAttempt(query = {}) {
  const res = mockRes();
  controller.start({ query }, res);
  const url = new URL(res.location);
  return { res, url, cookie: res.cookies.mockroom_google.value, state: url.searchParams.get('state'), nonce: url.searchParams.get('nonce') };
}

const idToken = (claims, key = privateKey) =>
  jwt.sign({ sub: 'g-123', email: 'Priya@Gmail.com', email_verified: true, name: 'Priya Shah', ...claims }, key, {
    algorithm: 'RS256',
    keyid: 'k1',
    audience: CLIENT_ID,
    issuer: 'https://accounts.google.com',
    expiresIn: '5m',
  });

let tokenRequest;
function googleReturns(token) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, init) => {
      tokenRequest = Object.fromEntries(new URLSearchParams(init.body));
      return { ok: true, json: async () => ({ id_token: token }) };
    }),
  );
}

async function finish(attempt, { token, state = attempt.state, cookie = attempt.cookie, extraQuery = {} } = {}) {
  googleReturns(token ?? idToken({ nonce: attempt.nonce }));
  const res = mockRes();
  await controller.callback({ query: { code: 'auth-code', state, ...extraQuery }, cookies: cookie ? { mockroom_google: cookie } : {} }, res);
  return res;
}

beforeEach(() => {
  db.users = [];
  tokenRequest = undefined;
  google.__setKeysForTest({ k1: publicKey });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe('GET /auth/google', () => {
  it('sends the browser to Google with state, nonce and a PKCE S256 challenge, and remembers them in an HttpOnly cookie', () => {
    const { res, url } = startAttempt({ next: '/book' });
    expect(res.status).toBe(302);
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('client_id')).toBe(CLIENT_ID);
    expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:5173/api/auth/google/callback');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('state')).toHaveLength(43);
    expect(url.searchParams.get('nonce')).toHaveLength(43);
    expect(res.cookies.mockroom_google.opts).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/api/auth/google' });
    expect(res.headers['Cache-Control']).toBe('no-store');
  });
});

describe('GET /auth/google/callback', () => {
  it('creates a password-less account for a new Google user, signs them in and returns them where they were going', async () => {
    const attempt = startAttempt({ next: '/book' });
    const res = await finish(attempt);

    expect(res.location).toBe('http://localhost:5173/book');
    expect(db.users).toHaveLength(1);
    expect(db.users[0]).toMatchObject({ email: 'priya@gmail.com', name: 'Priya Shah', google_sub: 'g-123', password_hash: null });
    expect(verifyToken(res.cookies[COOKIE_NAME].value)).toMatchObject({ sub: db.users[0].id });
    expect(res.cleared).toContain('mockroom_google'); // the attempt cookie is single-use
    // PKCE: the verifier sent to Google hashes to the challenge sent in the first redirect.
    const challenge = crypto.createHash('sha256').update(tokenRequest.code_verifier).digest('base64url');
    expect(challenge).toBe(attempt.url.searchParams.get('code_challenge'));
    expect(tokenRequest).toMatchObject({ code: 'auth-code', grant_type: 'authorization_code', client_secret: 'test-google-secret' });
  });

  it('signs a returning Google user into the same account', async () => {
    db.users.push({ id: 'u9', name: 'Priya', email: 'priya@gmail.com', password_hash: null, google_sub: 'g-123' });
    const res = await finish(startAttempt());
    expect(res.location).toBe('http://localhost:5173/');
    expect(db.users).toHaveLength(1);
    expect(verifyToken(res.cookies[COOKIE_NAME].value).sub).toBe('u9');
  });

  it('does not take over an existing password account with the same email', async () => {
    db.users.push({ id: 'u1', name: 'Someone', email: 'priya@gmail.com', password_hash: 'hash', google_sub: null });
    const res = await finish(startAttempt());
    expect(res.location).toBe('http://localhost:5173/login?error=google_exists');
    expect(res.cookies[COOKIE_NAME]).toBeUndefined();
    expect(db.users[0].google_sub).toBeNull();
  });

  const rejected = [
    ['a state that does not match (login CSRF)', (a) => ({ state: 'forged-state' })],
    ['a missing attempt cookie', () => ({ cookie: null }), 'google_expired'],
    ['a tampered attempt cookie', (a) => ({ cookie: `${a.cookie.slice(0, -4)}AAAA` }), 'google_expired'],
    ['an ID token with the wrong nonce (replay)', () => ({ token: idToken({ nonce: 'old-nonce' }) })],
    ['an ID token signed by someone other than Google', (a) => ({ token: idToken({ nonce: a.nonce }, attackerKey) })],
    ['an ID token issued for another app', (a) => ({ token: jwt.sign({ sub: 'g', email: 'x@y.z', email_verified: true, nonce: a.nonce }, privateKey, { algorithm: 'RS256', keyid: 'k1', audience: 'other-app', issuer: 'https://accounts.google.com' }) })],
    ['an unverified Google email', (a) => ({ token: idToken({ nonce: a.nonce, email_verified: false }) }), 'google_unverified'],
    ['the user pressing Cancel on Google', () => ({ extraQuery: { error: 'access_denied' } }), 'google_cancelled'],
  ];
  it.each(rejected)('rejects %s without signing anyone in', async (_label, tweak, reason = 'google_failed') => {
    const attempt = startAttempt();
    const res = await finish(attempt, tweak(attempt));
    expect(res.location).toBe(`http://localhost:5173/login?error=${reason}`);
    expect(res.cookies[COOKIE_NAME]).toBeUndefined();
    expect(db.users).toHaveLength(0);
  });

  it.each(['//evil.com', 'https://evil.com', '/\\evil.com', 'javascript:alert(1)'])('never redirects off-site (next=%s)', async (next) => {
    const res = await finish(startAttempt({ next }));
    expect(res.location).toBe('http://localhost:5173/');
  });
});
