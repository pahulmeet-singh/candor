import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { generateSlots, slotConfig } from '../services/slot.service.js';
import { ApiError } from '../utils/ApiError.js';
import { unwrap } from '../utils/db.js';

// Everything under /api/admin is behind requireAuth + requireAdmin (see routes/admin.routes.js).
// Explicit foreign-key hints (users!interviews_user_id_fkey) keep PostgREST embeds unambiguous now that
// payments and feedbacks also point at both users and interviews.

const USER_OF_INTERVIEW = 'user:users!interviews_user_id_fkey(id, name, email)';
const PAYMENT_OF_INTERVIEW = 'payment:payments!payments_interview_id_fkey(id, status, amount_paise, razorpay_payment_id)';
const first = (value) => (Array.isArray(value) ? (value[0] ?? null) : (value ?? null));

const toAdminPayment = (p) =>
  p && {
    id: p.id,
    status: p.status,
    amountPaise: p.amount_paise,
    razorpayPaymentId: p.razorpay_payment_id ?? null,
  };

const toAdminInterview = (row) => {
  const user = first(row.user);
  return {
    id: row.id,
    category: row.category,
    difficulty: row.difficulty,
    scheduledAt: row.scheduled_at,
    status: row.status,
    createdAt: row.created_at,
    submittedAt: row.submitted_at,
    user: user ? { id: user.id, name: user.name, email: user.email } : null,
    payment: toAdminPayment(first(row.payment)),
    overallScore: first(row.feedback)?.overall_score != null ? Number(first(row.feedback).overall_score) : null,
  };
};

const count = async (query) => {
  const { count: n, error } = await query;
  if (error) unwrap({ error });
  return n ?? 0;
};

// GET /api/admin/stats
export async function stats(_req, res) {
  const head = { count: 'exact', head: true };
  const nowIso = new Date().toISOString();
  const [users, admins, booked, upcoming, inProgress, completed, cancelled, paidRows, refundDue, scores] = await Promise.all([
    count(supabase.from('users').select('id', head)),
    count(supabase.from('users').select('id', head).eq('role', 'admin')),
    count(supabase.from('interviews').select('id', head).eq('status', 'booked')),
    count(supabase.from('interviews').select('id', head).eq('status', 'booked').gte('scheduled_at', nowIso)),
    count(supabase.from('interviews').select('id', head).eq('status', 'in_progress')),
    count(supabase.from('interviews').select('id', head).eq('status', 'completed')),
    count(supabase.from('interviews').select('id', head).eq('status', 'cancelled')),
    supabase.from('payments').select('amount_paise').eq('status', 'paid').then(unwrap),
    count(supabase.from('payments').select('id', head).eq('status', 'refund_due')),
    supabase.from('feedbacks').select('overall_score').then(unwrap),
  ]);

  const averageScore = scores.length ? Math.round((scores.reduce((sum, f) => sum + Number(f.overall_score), 0) / scores.length) * 10) / 10 : null;

  res.json({
    users: { total: users, admins },
    interviews: { booked, upcoming, inProgress, completed, cancelled },
    payments: { paidCount: paidRows.length, revenuePaise: paidRows.reduce((sum, p) => sum + p.amount_paise, 0), refundDue },
    averageScore,
    settings: {
      paymentsEnabled: env.PAYMENTS_ENABLED,
      feeRupees: env.SLOT_FEE_RUPEES,
      adminSignupEnabled: Boolean(env.ADMIN_SIGNUP_CODE),
      timezone: slotConfig.tz,
      startHour: slotConfig.startHour,
      endHour: slotConfig.endHour,
      slotMinutes: slotConfig.slotMinutes,
      daysAhead: slotConfig.daysAhead,
      sessionMinutes: env.SESSION_MINUTES,
    },
  });
}

// GET /api/admin/slots: the same grid students see, with who booked each slot and which slots are closed.
export async function slots(_req, res) {
  const days = generateSlots();
  const all = days.flatMap((day) => day.slots);
  const booked = new Map();
  const blocked = new Map();

  if (all.length) {
    const [rows, closed] = await Promise.all([
      supabase
        .from('interviews')
        .select(`id, category, difficulty, scheduled_at, status, ${USER_OF_INTERVIEW}, ${PAYMENT_OF_INTERVIEW}`)
        .neq('status', 'cancelled')
        .gte('scheduled_at', all[0])
        .lte('scheduled_at', all[all.length - 1])
        .then(unwrap),
      supabase.from('blocked_slots').select('starts_at, reason').gte('starts_at', all[0]).lte('starts_at', all[all.length - 1]).then(unwrap),
    ]);
    for (const row of rows) booked.set(new Date(row.scheduled_at).toISOString(), row);
    for (const row of closed) blocked.set(new Date(row.starts_at).toISOString(), row.reason ?? null);
  }

  res.json({
    timezone: slotConfig.tz,
    slotMinutes: slotConfig.slotMinutes,
    days: days.map((day) => ({
      date: day.date,
      slots: day.slots.map((startsAt) => {
        const interview = booked.get(startsAt);
        if (interview) return { startsAt, status: 'booked', interview: toAdminInterview(interview) };
        if (blocked.has(startsAt)) return { startsAt, status: 'blocked', reason: blocked.get(startsAt) };
        return { startsAt, status: 'open' };
      }),
    })),
  });
}

// POST /api/admin/slots/block  { slots: [iso], reason? }: booked slots are skipped (cancel the booking first).
export async function blockSlots(req, res) {
  const { slots: requested, reason } = req.valid.body;
  const grid = new Set(generateSlots().flatMap((day) => day.slots));
  const wanted = [...new Set(requested.map((s) => new Date(s).toISOString()))].filter((s) => grid.has(s));
  if (!wanted.length) throw new ApiError(422, 'None of those times are in the current slot grid.');

  const taken = unwrap(await supabase.from('interviews').select('scheduled_at').in('scheduled_at', wanted).neq('status', 'cancelled'));
  const takenSet = new Set(taken.map((t) => new Date(t.scheduled_at).toISOString()));
  const toBlock = wanted.filter((s) => !takenSet.has(s));

  if (toBlock.length) {
    unwrap(
      await supabase
        .from('blocked_slots')
        .upsert(toBlock.map((starts_at) => ({ starts_at, reason: reason || null, created_by: req.user.id })), { onConflict: 'starts_at' }),
    );
  }
  res.json({ blocked: toBlock.length, skippedBooked: takenSet.size });
}

// POST /api/admin/slots/unblock  { slots: [iso] }
export async function unblockSlots(req, res) {
  const wanted = [...new Set(req.valid.body.slots.map((s) => new Date(s).toISOString()))];
  const removed = unwrap(await supabase.from('blocked_slots').delete().in('starts_at', wanted).select('starts_at'));
  res.json({ unblocked: removed.length });
}

// GET /api/admin/interviews?status=
export async function interviews(req, res) {
  const { status } = req.valid.query;
  let query = supabase
    .from('interviews')
    .select(`id, category, difficulty, scheduled_at, status, created_at, submitted_at, ${USER_OF_INTERVIEW}, ${PAYMENT_OF_INTERVIEW}, feedback:feedbacks(overall_score)`)
    .order('scheduled_at', { ascending: false })
    .limit(300);
  if (status) query = query.eq('status', status);
  res.json({ interviews: unwrap(await query).map(toAdminInterview) });
}

// PATCH /api/admin/interviews/:id  { status: 'cancelled' }: an admin cancellation flags any paid fee for refund.
export async function cancelInterview(req, res) {
  const updated = unwrap(
    await supabase
      .from('interviews')
      .update({ status: 'cancelled' })
      .eq('id', req.params.id)
      .eq('status', 'booked')
      .select(`id, category, difficulty, scheduled_at, status, created_at, submitted_at, ${USER_OF_INTERVIEW}`)
      .maybeSingle(),
  );
  if (!updated) throw new ApiError(409, 'Only booked (not started) sessions can be cancelled.');

  const refunds = unwrap(
    await supabase
      .from('payments')
      .update({ status: 'refund_due', note: 'Session cancelled by admin' })
      .eq('interview_id', updated.id)
      .eq('status', 'paid')
      .select('id'),
  );
  res.json({ interview: toAdminInterview(updated), refundFlagged: refunds.length > 0 });
}

// GET /api/admin/payments?status=
export async function payments(req, res) {
  const { status } = req.valid.query;
  let query = supabase
    .from('payments')
    .select('id, interview_id, razorpay_order_id, razorpay_payment_id, amount_paise, currency, status, booking, note, created_at, paid_at, user:users!payments_user_id_fkey(id, name, email)')
    .order('created_at', { ascending: false })
    .limit(300);
  if (status) query = query.eq('status', status);
  const rows = unwrap(await query);
  res.json({
    payments: rows.map((p) => {
      const user = first(p.user);
      return {
        id: p.id,
        interviewId: p.interview_id,
        razorpayOrderId: p.razorpay_order_id,
        razorpayPaymentId: p.razorpay_payment_id,
        amountPaise: p.amount_paise,
        currency: p.currency,
        status: p.status,
        slot: p.booking?.scheduledAt ?? null,
        category: p.booking?.category ?? null,
        note: p.note,
        createdAt: p.created_at,
        paidAt: p.paid_at,
        user: user ? { id: user.id, name: user.name, email: user.email } : null,
      };
    }),
  });
}

// PATCH /api/admin/payments/:id  { status: 'refunded' | 'refund_due', note? }
// Refunds themselves are issued from the Razorpay Dashboard; this records that it was done.
export async function updatePayment(req, res) {
  const { status, note } = req.valid.body;
  const from = status === 'refunded' ? ['refund_due', 'paid'] : ['paid'];
  const updated = unwrap(
    await supabase
      .from('payments')
      .update({ status, ...(note !== undefined && { note }) })
      .eq('id', req.params.id)
      .in('status', from)
      .select('id, status, note')
      .maybeSingle(),
  );
  if (!updated) throw new ApiError(409, status === 'refunded' ? 'Only paid payments can be marked refunded.' : 'Only paid payments can be flagged for refund.');
  res.json({ payment: updated });
}

// GET /api/admin/users
export async function users(_req, res) {
  const rows = unwrap(
    await supabase
      .from('users')
      .select('id, name, email, role, target_role, created_at, interviews:interviews!interviews_user_id_fkey(count)')
      .order('created_at', { ascending: false })
      .limit(500),
  );
  res.json({
    users: rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role ?? 'user',
      targetRole: u.target_role,
      createdAt: u.created_at,
      sessions: first(u.interviews)?.count ?? 0,
    })),
  });
}

// PATCH /api/admin/users/:id  { role }: you cannot change your own role, so there is always at least one admin.
export async function updateUser(req, res) {
  if (req.params.id === req.user.id) throw new ApiError(409, 'You cannot change your own role.');
  const updated = unwrap(await supabase.from('users').update({ role: req.valid.body.role }).eq('id', req.params.id).select('id, role').maybeSingle());
  if (!updated) throw new ApiError(404, 'User not found.');
  res.json({ user: updated });
}
