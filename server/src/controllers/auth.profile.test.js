import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory "users" table: just the query-builder calls the profile endpoints use.
const db = { users: [] };

function query(table) {
  const filters = [];
  let patch = null;
  let limit = Infinity;
  const run = () => {
    const rows = db[table].filter((r) => filters.every((f) => f(r))).slice(0, limit);
    if (patch) rows.forEach((r) => Object.assign(r, patch));
    return { data: rows, error: null };
  };
  const builder = {
    select: () => builder,
    update: (p) => ((patch = p), builder),
    eq: (col, v) => (filters.push((r) => r[col] === v), builder),
    neq: (col, v) => (filters.push((r) => r[col] !== v), builder),
    limit: (n) => ((limit = n), builder),
    single: async () => ({ data: run().data[0], error: null }),
    maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
    then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
  };
  return builder;
}

vi.mock('../config/supabase.js', () => ({ supabase: { from: (table) => query(table) } }));

// Fake Storage: remembers which avatar files exist.
const files = new Set();
vi.mock('../services/storage.service.js', () => ({
  uploadAvatar: async (path) => void files.add(path),
  removeAvatar: async (path) => void files.delete(path),
  avatarPublicUrl: (path) => `https://cdn.test/avatars/${path}`,
}));

const auth = await import('./auth.controller.js');
const { changePasswordSchema, presetAvatarSchema, updateProfileSchema } = await import('../schemas/auth.schema.js');

function mockRes() {
  const res = { statusCode: 200, body: undefined, cookies: {} };
  res.status = (code) => ((res.statusCode = code), res);
  res.json = (body) => ((res.body = body), res);
  res.end = () => res;
  res.cookie = (name, value) => ((res.cookies[name] = value), res);
  return res;
}

const PASSWORD = 'Passw0rd1';
const call = (handler, schema, body) => {
  const res = mockRes();
  return handler({ user: { id: 'u1' }, valid: { body: schema.parse(body) } }, res).then(() => res);
};

beforeEach(async () => {
  files.clear();
  db.users = [
    { id: 'u1', name: 'Asha Verma', email: 'asha@example.com', password_hash: await bcrypt.hash(PASSWORD, 4), target_role: null, role: 'user', created_at: '2026-10-01T00:00:00Z' },
    { id: 'u2', name: 'Ravi', email: 'ravi@example.com', password_hash: 'x', target_role: null, role: 'user', created_at: '2026-10-01T00:00:00Z' },
  ];
});

describe('PATCH /auth/me (update profile)', () => {
  it('updates name and target role without a password when the email stays the same', async () => {
    const res = await call(auth.updateProfile, updateProfileSchema, { name: 'Asha V', email: 'ASHA@example.com', targetRole: 'Backend developer' });
    expect(res.body.user).toMatchObject({ name: 'Asha V', email: 'asha@example.com', targetRole: 'Backend developer' });
    expect(res.body.user.password_hash).toBeUndefined();
    expect(res.cookies).toEqual({}); // same email: no new token
  });

  it('needs the correct current password to change the email, then issues a fresh token', async () => {
    const body = { name: 'Asha Verma', email: 'asha.new@example.com' };
    await expect(call(auth.updateProfile, updateProfileSchema, body)).rejects.toMatchObject({ status: 422, fieldErrors: { currentPassword: expect.any(String) } });
    await expect(call(auth.updateProfile, updateProfileSchema, { ...body, currentPassword: 'wrong-pass1' })).rejects.toMatchObject({
      status: 422,
      fieldErrors: { currentPassword: 'That password is not correct.' },
    });

    const res = await call(auth.updateProfile, updateProfileSchema, { ...body, currentPassword: PASSWORD });
    expect(res.body.user.email).toBe('asha.new@example.com');
    expect(res.cookies.mockroom_token).toBeTruthy();
  });

  it('refuses an email that belongs to another account', async () => {
    await expect(
      call(auth.updateProfile, updateProfileSchema, { name: 'Asha Verma', email: 'ravi@example.com', currentPassword: PASSWORD }),
    ).rejects.toMatchObject({ status: 409, fieldErrors: { email: expect.stringMatching(/already exists/) } });
    expect(db.users[0].email).toBe('asha@example.com');
  });
});

describe('PUT /auth/password', () => {
  it('changes the password only when the current one is correct', async () => {
    await expect(call(auth.changePassword, changePasswordSchema, { currentPassword: 'wrong-pass1', newPassword: 'NewPassw0rd' })).rejects.toMatchObject({ status: 422 });

    const res = await call(auth.changePassword, changePasswordSchema, { currentPassword: PASSWORD, newPassword: 'NewPassw0rd' });
    expect(res.statusCode).toBe(204);
    expect(await bcrypt.compare('NewPassw0rd', db.users[0].password_hash)).toBe(true);
  });

  it('rejects a weak or unchanged new password before touching the database', () => {
    expect(changePasswordSchema.safeParse({ currentPassword: PASSWORD, newPassword: 'short' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: PASSWORD, newPassword: PASSWORD }).success).toBe(false);
  });
});

describe('profile picture', () => {
  const upload = async () => {
    const res = mockRes();
    await auth.uploadAvatar({ user: { id: 'u1' }, file: { mimetype: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff]) } }, res);
    return res;
  };

  it('stores an uploaded photo and returns its public URL', async () => {
    const res = await upload();
    expect(res.statusCode).toBe(201);
    expect(res.body.user.avatar).toEqual({ type: 'upload', url: expect.stringMatching(/^https:\/\/cdn\.test\/avatars\/u1\/.+\.jpg$/) });
    expect(files.size).toBe(1);
  });

  it('switching to a preset deletes the old uploaded file', async () => {
    await upload();
    const res = await call(auth.setPresetAvatar, presetAvatarSchema, { preset: 'mint' });
    expect(res.body.user.avatar).toEqual({ type: 'preset', id: 'mint' });
    expect(files.size).toBe(0);
    expect(db.users[0].avatar).toBe('preset:mint');
  });

  it('rejects an unknown preset id', () => {
    expect(presetAvatarSchema.safeParse({ preset: 'not-a-real-one' }).success).toBe(false);
  });

  it('removing goes back to initials', async () => {
    await upload();
    const res = mockRes();
    await auth.removeAvatar({ user: { id: 'u1' } }, res);
    expect(res.body.user.avatar).toBeNull();
    expect(files.size).toBe(0);
  });
});
