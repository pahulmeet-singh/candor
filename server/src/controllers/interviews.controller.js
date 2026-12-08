import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { createBooking } from '../services/booking.service.js';
import { DETAIL_COLUMNS, findOwnedInterview, hasCancelReason, listColumns } from '../services/interview.service.js';
import { ApiError } from '../utils/ApiError.js';
import { unwrap } from '../utils/db.js';
import { toInterview } from '../utils/serialize.js';

const GROUPS = {
  upcoming: ['booked', 'in_progress'],
  completed: ['completed'],
  cancelled: ['cancelled'],
};

export async function list(req, res) {
  const { status, category } = req.valid.query;
  let query = supabase.from('interviews').select(listColumns()).eq('user_id', req.user.id).order('scheduled_at', { ascending: false }).limit(100);
  if (category) query = query.eq('category', category);

  // Filter on the serialized status so a booking that just passed its joining time lands in the right tab.
  const interviews = unwrap(await query)
    .map((row) => toInterview(row, { user: req.user }))
    .filter((interview) => !status || GROUPS[status].includes(interview.status));
  res.json({ interviews });
}

export async function getOne(req, res) {
  const row = await findOwnedInterview(req.user.id, req.params.id);
  res.json({ interview: toInterview(row, { detail: true, user: req.user }) });
}

export async function create(req, res) {
  // With payments on, a slot is only booked once its Razorpay payment is verified (see payments.controller.js).
  if (env.PAYMENTS_ENABLED) {
    throw new ApiError(402, `Booking a slot costs ₹${env.SLOT_FEE_RUPEES}. Please complete the payment to confirm it.`);
  }
  const row = await createBooking(req.user.id, req.valid.body);
  res.status(201).location(`/api/interviews/${row.id}`).json({ interview: toInterview(row, { user: req.user }) });
}

// PATCH /api/interviews/:id  { status: 'cancelled' }
export async function cancel(req, res) {
  const row = await findOwnedInterview(req.user.id, req.params.id);
  if (toInterview(row, { user: req.user }).status !== 'booked') throw new ApiError(409, 'Only upcoming sessions can be cancelled.');

  const updated = unwrap(
    await supabase
      .from('interviews')
      .update({ status: 'cancelled', ...(hasCancelReason() && { cancel_reason: 'user' }) })
      .eq('id', row.id)
      .eq('status', 'booked')
      .select(DETAIL_COLUMNS)
      .maybeSingle(),
  );
  if (!updated) throw new ApiError(409, 'This session changed while you were cancelling it. Refresh and try again.');
  res.json({ interview: toInterview(updated, { user: req.user }) });
}
