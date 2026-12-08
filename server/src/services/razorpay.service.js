import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// Razorpay over plain HTTP REST (same approach as the Gemini service): no SDK needed.
// Flow: server creates an ORDER (fixed amount) → browser opens Razorpay Checkout for that order → Razorpay returns
// { order_id, payment_id, signature } → server checks the signature with the secret key AND asks Razorpay for the
// payment's real status. Only a payment Razorpay reports as captured (money received) books the slot.

export const slotFeePaise = () => env.SLOT_FEE_RUPEES * 100; // Razorpay amounts are in the smallest unit (paise)

const authHeader = () => `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}`;

// One place for talking to Razorpay: auth, timeout, and turning failures into a friendly 502.
async function razorpay(method, path, body, { fetchImpl = fetch, failMessage }) {
  let res;
  try {
    res = await fetchImpl(`${env.RAZORPAY_API_URL}${path}`, {
      method,
      headers: { Authorization: authHeader(), 'Content-Type': 'application/json' },
      ...(body && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    console.error('[razorpay] network error:', err.message);
    throw new ApiError(502, 'Could not reach the payment service. Please try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('[razorpay]', method, path, res.status, data?.error?.description ?? data);
    if (res.status === 401) console.error('         Check RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET in server/.env');
    const error = new ApiError(502, failMessage);
    error.razorpay = data?.error;
    throw error;
  }
  return data;
}

export function createOrder({ amountPaise, receipt, notes }, fetchImpl = fetch) {
  return razorpay(
    'POST',
    '/orders',
    { amount: amountPaise, currency: 'INR', receipt: receipt.slice(0, 40), notes },
    { fetchImpl, failMessage: 'Could not start the payment. Please try again.' },
  ); // → { id: 'order_...', amount, currency, status: 'created', ... }
}

// The payment as Razorpay sees it: { id, order_id, amount, currency, status: created|authorized|captured|failed|refunded, ... }
export function fetchPayment(paymentId, fetchImpl = fetch) {
  return razorpay('GET', `/payments/${encodeURIComponent(paymentId)}`, null, {
    fetchImpl,
    failMessage: 'Could not confirm the payment with Razorpay. Please try again in a moment.',
  });
}

// "authorized" means the bank approved it but the money is not collected yet (Razorpay refunds it after a few days
// unless it is captured). Capturing here is what actually takes the ₹20.
export function capturePayment(paymentId, amountPaise, currency = 'INR', fetchImpl = fetch) {
  return razorpay('POST', `/payments/${encodeURIComponent(paymentId)}/capture`, { amount: amountPaise, currency }, {
    fetchImpl,
    failMessage: 'Could not complete the payment. Please try again in a moment.',
  });
}

// HMAC-SHA256 of "order_id|payment_id" with the key secret must equal the signature Checkout handed back.
export function isValidSignature({ orderId, paymentId, signature }, secret = env.RAZORPAY_KEY_SECRET) {
  if (!orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b); // constant-time compare
}

// Decides whether a payment (as reported by Razorpay) really paid for this order.
// Returns 'captured' (book it), 'authorized' (capture first, then book) or 'failed' (do not book).
export function judgePayment(payment, { orderId, amountPaise }) {
  if (!payment || payment.order_id !== orderId || Number(payment.amount) !== amountPaise) return 'failed';
  if (payment.status === 'captured') return 'captured';
  if (payment.status === 'authorized') return 'authorized';
  return 'failed'; // created (never finished), failed, refunded
}
