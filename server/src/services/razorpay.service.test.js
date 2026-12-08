import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createOrder, isValidSignature, slotFeePaise } from './razorpay.service.js';

const SECRET = 'test_razorpay_secret'; // matches vitest.config.js
const sign = (orderId, paymentId, secret = SECRET) => crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

describe('slot fee', () => {
  it('defaults to ₹20, sent to Razorpay in paise', () => {
    expect(slotFeePaise()).toBe(2000);
  });
});

describe('isValidSignature', () => {
  it('accepts the signature Razorpay computes with our secret', () => {
    expect(isValidSignature({ orderId: 'order_A', paymentId: 'pay_B', signature: sign('order_A', 'pay_B') })).toBe(true);
  });

  it('rejects a signature made with another secret, or for another order', () => {
    expect(isValidSignature({ orderId: 'order_A', paymentId: 'pay_B', signature: sign('order_A', 'pay_B', 'wrong') })).toBe(false);
    expect(isValidSignature({ orderId: 'order_X', paymentId: 'pay_B', signature: sign('order_A', 'pay_B') })).toBe(false);
  });

  it('rejects missing or malformed values without throwing', () => {
    expect(isValidSignature({ orderId: 'order_A', paymentId: 'pay_B', signature: '' })).toBe(false);
    expect(isValidSignature({ orderId: 'order_A', paymentId: 'pay_B', signature: 'abc' })).toBe(false);
  });
});

describe('createOrder', () => {
  it('posts the amount in paise with Basic auth and returns the order', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: 'order_123', amount: 2000, currency: 'INR' }), { status: 200 }));
    const order = await createOrder({ amountPaise: 2000, receipt: 'slot_1', notes: { a: 'b' } }, fetchImpl);
    expect(order.id).toBe('order_123');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.razorpay.com/v1/orders');
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from('rzp_test_placeholder:test_razorpay_secret').toString('base64')}`);
    expect(JSON.parse(init.body)).toMatchObject({ amount: 2000, currency: 'INR', receipt: 'slot_1' });
  });

  it('turns a Razorpay error into a friendly 502', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ error: { description: 'Authentication failed' } }), { status: 401 }));
    await expect(createOrder({ amountPaise: 2000, receipt: 'r' }, fetchImpl)).rejects.toMatchObject({ status: 502 });
  });
});
