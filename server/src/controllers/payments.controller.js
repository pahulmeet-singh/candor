import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { assertBookable, createBooking, isSlotTaken } from '../services/booking.service.js';
import { DETAIL_COLUMNS } from '../services/interview.service.js';
import { capturePayment, createOrder, fetchPayment, isValidSignature, judgePayment, slotFeePaise } from '../services/razorpay.service.js';
import { ApiError } from '../utils/ApiError.js';
import { unwrap } from '../utils/db.js';
import { toInterview } from '../utils/serialize.js';

// GET /api/payments/config: tells the booking page whether to open Razorpay and how much to show.
// The key id is public by design (Checkout needs it in the browser); the secret never leaves the server.
export function config(_req, res) {
  res.json({
    enabled: env.PAYMENTS_ENABLED,
    amountPaise: slotFeePaise(),
    feeRupees: env.SLOT_FEE_RUPEES,
    currency: 'INR',
    keyId: env.PAYMENTS_ENABLED ? env.RAZORPAY_KEY_ID : null,
  });
}

// POST /api/payments/order  { category, difficulty, scheduledAt, resumeId }
// Checks the slot first (so nobody pays for a slot that is already gone), then creates a Razorpay order.
export async function createPaymentOrder(req, res) {
  if (!env.PAYMENTS_ENABLED) throw new ApiError(400, 'Payments are turned off on this server.');

  const booking = req.valid.body;
  const startsAt = await assertBookable(req.user.id, booking);
  if (await isSlotTaken(startsAt)) throw new ApiError(409, 'Someone just booked that slot. Pick another time.');

  const user = unwrap(await supabase.from('users').select('name, email').eq('id', req.user.id).single());
  const amountPaise = slotFeePaise();
  const order = await createOrder({
    amountPaise,
    receipt: `slot_${Date.now()}`,
    notes: { userId: req.user.id, slot: startsAt, category: booking.category },
  });

  unwrap(
    await supabase.from('payments').insert({
      user_id: req.user.id,
      razorpay_order_id: order.id,
      amount_paise: amountPaise,
      currency: 'INR',
      status: 'created',
      booking: { category: booking.category, difficulty: booking.difficulty, scheduledAt: startsAt, resumeId: booking.resumeId ?? null },
    }),
  );

  res.status(201).json({
    orderId: order.id,
    amount: order.amount ?? amountPaise,
    currency: order.currency ?? 'INR',
    keyId: env.RAZORPAY_KEY_ID,
    prefill: { name: user.name, email: user.email },
  });
}

const PAYMENT_FAILED = 'Payment failed. Your slot was NOT booked. If any money was deducted, your bank returns it automatically; if not, contact us with your payment id.';

// Asks Razorpay what really happened to this payment and makes sure the money is collected.
// Returns true only when Razorpay reports the payment as captured for this exact order and amount.
async function confirmWithRazorpay({ orderId, paymentId, amountPaise }) {
  const payment = await fetchPayment(paymentId);
  const verdict = judgePayment(payment, { orderId, amountPaise });
  if (verdict === 'captured') return { ok: true, status: payment.status };
  if (verdict === 'failed') return { ok: false, status: payment?.status ?? 'unknown' };

  // 'authorized': the bank approved it, but Razorpay only keeps the money once it is captured.
  try {
    const captured = await capturePayment(paymentId, amountPaise);
    return { ok: captured.status === 'captured', status: captured.status };
  } catch (err) {
    // A parallel request may have captured it a moment earlier: check once more before giving up.
    const again = await fetchPayment(paymentId);
    if (judgePayment(again, { orderId, amountPaise }) === 'captured') return { ok: true, status: again.status };
    throw err;
  }
}

// POST /api/payments/verify  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// The only way a paid booking is created: valid signature → Razorpay confirms the money was captured → mark paid →
// insert the interview. A failed, pending or mismatched payment never books anything.
export async function verifyPayment(req, res) {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.valid.body;

  const payment = unwrap(await supabase.from('payments').select().eq('razorpay_order_id', orderId).eq('user_id', req.user.id).maybeSingle());
  if (!payment) throw new ApiError(404, 'Payment not found.');

  if (!isValidSignature({ orderId, paymentId, signature })) {
    throw new ApiError(400, 'Payment could not be verified. If money was deducted, contact us with your payment id.');
  }

  // Idempotent: a double click or a retried request returns the booking that was already made.
  if (payment.status === 'paid' && payment.interview_id) {
    const existing = unwrap(await supabase.from('interviews').select(DETAIL_COLUMNS).eq('id', payment.interview_id).single());
    return res.json({ interview: toInterview(existing, { user: req.user }) });
  }
  if (payment.status === 'refund_due' || payment.status === 'refunded') {
    throw new ApiError(409, 'This payment was received, but the slot could not be booked. It is marked for a refund.');
  }

  // The signature only proves Checkout's message came from Razorpay. Ask Razorpay directly whether money was received.
  const confirmed = await confirmWithRazorpay({ orderId, paymentId, amountPaise: payment.amount_paise });
  if (!confirmed.ok) {
    unwrap(
      await supabase
        .from('payments')
        .update({ status: 'failed', razorpay_payment_id: paymentId, note: `Razorpay reported the payment as "${confirmed.status}"` })
        .eq('id', payment.id)
        .in('status', ['created', 'failed']),
    );
    throw new ApiError(402, PAYMENT_FAILED);
  }

  // Claim the row (created/failed → paid). The status filter stops two parallel verifies from both booking.
  const claimed = unwrap(
    await supabase
      .from('payments')
      .update({ status: 'paid', razorpay_payment_id: paymentId, paid_at: new Date().toISOString(), note: null })
      .eq('id', payment.id)
      .in('status', ['created', 'failed'])
      .select()
      .maybeSingle(),
  );
  if (!claimed) throw new ApiError(409, 'This payment is already being processed. Refresh your sessions in a moment.');

  try {
    const row = await createBooking(req.user.id, payment.booking);
    unwrap(await supabase.from('payments').update({ interview_id: row.id }).eq('id', payment.id));
    res.status(201).location(`/api/interviews/${row.id}`).json({ interview: toInterview(row, { user: req.user }) });
  } catch (err) {
    // Paid, but the slot vanished between order and payment (someone else paid first, or an admin closed it).
    if (err instanceof ApiError && (err.status === 409 || err.status === 422)) {
      unwrap(await supabase.from('payments').update({ status: 'refund_due', note: `Slot unavailable after payment: ${err.message}` }).eq('id', payment.id));
      throw new ApiError(409, `Your payment (${paymentId}) went through, but that slot was taken a moment earlier. It has been flagged for a refund. Please pick another slot.`);
    }
    throw err;
  }
}

// POST /api/payments/failure  { razorpay_order_id, reason }: Checkout reported a failed attempt. For the admin's records.
export async function recordFailure(req, res) {
  const { razorpay_order_id: orderId, reason } = req.valid.body;
  unwrap(
    await supabase
      .from('payments')
      .update({ status: 'failed', note: reason ?? 'Payment failed' })
      .eq('razorpay_order_id', orderId)
      .eq('user_id', req.user.id)
      .eq('status', 'created'),
  );
  res.status(204).end();
}
