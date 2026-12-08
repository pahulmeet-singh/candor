import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// A tiny in-memory stand-in for the Supabase query builder: just enough (eq / neq / in / gte / lte / limit,
// select / insert / update, single / maybeSingle) to run the payment controller against real logic.
const db = { users: [], interviews: [], payments: [], blocked_slots: [], resumes: [] };

function query(table) {
  const filters = [];
  let op = 'select';
  let payload = null;
  let head = false;
  let limit = Infinity;
  const builder = {
    select(_cols, opts) {
      if (op === 'select') head = Boolean(opts?.head);
      return builder;
    },
    insert(row) {
      op = 'insert';
      payload = row;
      return builder;
    },
    update(patch) {
      op = 'update';
      payload = patch;
      return builder;
    },
    eq: (col, v) => (filters.push((r) => r[col] === v), builder),
    neq: (col, v) => (filters.push((r) => r[col] !== v), builder),
    in: (col, vs) => (filters.push((r) => vs.includes(r[col])), builder),
    gte: (col, v) => (filters.push((r) => r[col] >= v), builder),
    lte: (col, v) => (filters.push((r) => r[col] <= v), builder),
    order: () => builder,
    limit: (n) => ((limit = n), builder),
    run() {
      const rows = db[table];
      if (op === 'insert') {
        const row = { id: crypto.randomUUID(), status: 'booked', created_at: new Date().toISOString(), ...payload };
        if (table === 'interviews' && rows.some((r) => r.scheduled_at === row.scheduled_at && r.status !== 'cancelled')) {
          return { data: null, error: { code: '23505', message: 'duplicate key' } };
        }
        rows.push(row);
        return { data: [row], error: null };
      }
      const matched = rows.filter((r) => filters.every((f) => f(r))).slice(0, limit);
      if (op === 'update') matched.forEach((r) => Object.assign(r, payload));
      return { data: head ? null : matched, error: null, count: matched.length };
    },
    async single() {
      const { data, error } = builder.run();
      return error ? { data: null, error } : data.length === 1 ? { data: data[0], error: null } : { data: null, error: { code: 'PGRST116', message: 'not one row' } };
    },
    async maybeSingle() {
      const { data, error } = builder.run();
      return error ? { data: null, error } : { data: data[0] ?? null, error: null };
    },
    then: (resolve, reject) => Promise.resolve(builder.run()).then(resolve, reject),
  };
  return builder;
}

vi.mock('../config/supabase.js', () => ({ supabase: { from: (table) => query(table) } }));

// A fake Razorpay API: payment status per payment id, and a record of capture calls.
const razorpay = { payments: {}, captures: [] };
vi.stubGlobal('fetch', async (url, init = {}) => {
  const path = new URL(url).pathname;
  const capture = path.match(/\/payments\/([^/]+)\/capture$/);
  if (capture && init.method === 'POST') {
    const p = razorpay.payments[capture[1]];
    razorpay.captures.push(capture[1]);
    p.status = 'captured';
    return new Response(JSON.stringify(p), { status: 200 });
  }
  const fetchOne = path.match(/\/payments\/([^/]+)$/);
  if (fetchOne) {
    const p = razorpay.payments[fetchOne[1]];
    return p ? new Response(JSON.stringify(p), { status: 200 }) : new Response(JSON.stringify({ error: { description: 'not found' } }), { status: 400 });
  }
  return new Response('{}', { status: 404 });
});
const rzpPayment = (id, orderId, status, amount = 2000) => (razorpay.payments[id] = { id, order_id: orderId, amount, currency: 'INR', status });

const { generateSlots } = await import('../services/slot.service.js');
const payments = await import('./payments.controller.js');

const SECRET = 'test_razorpay_secret';
const sign = (orderId, paymentId) => crypto.createHmac('sha256', SECRET).update(`${orderId}|${paymentId}`).digest('hex');

function mockRes() {
  const res = { statusCode: 200, body: undefined };
  res.status = (code) => ((res.statusCode = code), res);
  res.location = () => res;
  res.json = (body) => ((res.body = body), res);
  res.end = () => res;
  return res;
}

const student = { id: 'user-1', name: 'Asha', email: 'asha@example.com', role: 'user' };
let slot;

function seedOrder(orderId, overrides = {}, { paymentId = orderId.replace('order', 'pay'), status = 'captured' } = {}) {
  rzpPayment(paymentId, orderId, status);
  db.payments.push({
    id: crypto.randomUUID(),
    user_id: student.id,
    razorpay_order_id: orderId,
    amount_paise: 2000,
    status: 'created',
    interview_id: null,
    booking: { category: 'frontend', difficulty: 'intermediate', scheduledAt: slot, resumeId: null },
    ...overrides,
  });
}

const verifyReq = (orderId, paymentId, signature = sign(orderId, paymentId)) => ({
  user: { id: student.id },
  valid: { body: { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } },
});

beforeEach(() => {
  razorpay.payments = {};
  razorpay.captures = [];
  for (const key of Object.keys(db)) db[key] = [];
  db.users.push(student);
  slot = generateSlots()[0].slots[0];
});

describe('POST /payments/verify', () => {
  it('books the slot only after a valid signature, and links the payment', async () => {
    seedOrder('order_A');
    const res = mockRes();
    await payments.verifyPayment(verifyReq('order_A', 'pay_A'), res);

    expect(res.statusCode).toBe(201);
    expect(res.body.interview.status).toBe('booked');
    expect(db.interviews).toHaveLength(1);
    const payment = db.payments[0];
    expect(payment).toMatchObject({ status: 'paid', razorpay_payment_id: 'pay_A', interview_id: db.interviews[0].id });
  });

  it('does NOT book when Razorpay reports the payment as failed, and says so', async () => {
    seedOrder('order_FAIL', {}, { status: 'failed' });
    await expect(payments.verifyPayment(verifyReq('order_FAIL', 'pay_FAIL'), mockRes())).rejects.toMatchObject({
      status: 402,
      message: expect.stringMatching(/Payment failed/),
    });
    expect(db.interviews).toHaveLength(0);
    expect(db.payments[0].status).toBe('failed');
  });

  it('does NOT book a payment that never completed', async () => {
    seedOrder('order_PEND', {}, { status: 'created' });
    await expect(payments.verifyPayment(verifyReq('order_PEND', 'pay_PEND'), mockRes())).rejects.toMatchObject({ status: 402 });
    expect(db.interviews).toHaveLength(0);
  });

  it('does NOT book when the paid amount or order does not match', async () => {
    seedOrder('order_AMT', {}, { status: 'captured' });
    razorpay.payments.pay_AMT.amount = 100; // ₹1 instead of ₹20
    await expect(payments.verifyPayment(verifyReq('order_AMT', 'pay_AMT'), mockRes())).rejects.toMatchObject({ status: 402 });
    expect(db.interviews).toHaveLength(0);
  });

  it('captures an authorized payment, then books', async () => {
    seedOrder('order_AUTH', {}, { status: 'authorized' });
    const res = mockRes();
    await payments.verifyPayment(verifyReq('order_AUTH', 'pay_AUTH'), res);
    expect(razorpay.captures).toEqual(['pay_AUTH']);
    expect(res.statusCode).toBe(201);
    expect(db.interviews).toHaveLength(1);
  });

  it('rejects a forged signature and books nothing', async () => {
    seedOrder('order_B');
    await expect(payments.verifyPayment(verifyReq('order_B', 'pay_B', 'f'.repeat(64)), mockRes())).rejects.toMatchObject({ status: 400 });
    expect(db.interviews).toHaveLength(0);
    expect(db.payments[0].status).toBe('created');
  });

  it("cannot verify someone else's order", async () => {
    seedOrder('order_C', { user_id: 'someone-else' });
    await expect(payments.verifyPayment(verifyReq('order_C', 'pay_C'), mockRes())).rejects.toMatchObject({ status: 404 });
  });

  it('is idempotent: verifying twice returns the same booking', async () => {
    seedOrder('order_D');
    await payments.verifyPayment(verifyReq('order_D', 'pay_D'), mockRes());
    const again = mockRes();
    await payments.verifyPayment(verifyReq('order_D', 'pay_D'), again);
    expect(again.statusCode).toBe(200);
    expect(db.interviews).toHaveLength(1);
  });

  it('flags the payment for refund when the slot was taken in the meantime', async () => {
    db.interviews.push({ id: 'other', user_id: 'user-2', scheduled_at: slot, status: 'booked' });
    seedOrder('order_E');
    await expect(payments.verifyPayment(verifyReq('order_E', 'pay_E'), mockRes())).rejects.toMatchObject({ status: 409 });
    expect(db.payments[0].status).toBe('refund_due');
    expect(db.interviews).toHaveLength(1);
  });

  it('flags for refund when an admin closed the slot after the order was made', async () => {
    db.blocked_slots.push({ starts_at: slot });
    seedOrder('order_F');
    await expect(payments.verifyPayment(verifyReq('order_F', 'pay_F'), mockRes())).rejects.toMatchObject({ status: 409 });
    expect(db.payments[0].status).toBe('refund_due');
  });
});

describe('POST /payments/order', () => {
  it('refuses to take money for a slot that is already booked', async () => {
    db.interviews.push({ id: 'other', user_id: 'user-2', scheduled_at: slot, status: 'booked' });
    const req = { user: { id: student.id }, valid: { body: { category: 'frontend', difficulty: 'intermediate', scheduledAt: slot } } };
    await expect(payments.createPaymentOrder(req, mockRes())).rejects.toMatchObject({ status: 409 });
    expect(db.payments).toHaveLength(0);
  });

  it('refuses a slot an admin has closed', async () => {
    db.blocked_slots.push({ starts_at: slot });
    const req = { user: { id: student.id }, valid: { body: { category: 'frontend', difficulty: 'intermediate', scheduledAt: slot } } };
    await expect(payments.createPaymentOrder(req, mockRes())).rejects.toMatchObject({ status: 422 });
  });
});
