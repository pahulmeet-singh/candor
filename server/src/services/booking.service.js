import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { ApiError } from '../utils/ApiError.js';
import { unwrap } from '../utils/db.js';
import { DETAIL_COLUMNS } from './interview.service.js';
import { isBookableSlot } from './slot.service.js';

// The rules for "can this student book this slot?", shared by free booking (POST /interviews) and paid booking
// (POST /payments/order, then /payments/verify), so both paths behave exactly the same.

export async function isSlotBlocked(startsAt) {
  const row = unwrap(await supabase.from('blocked_slots').select('starts_at').eq('starts_at', startsAt).maybeSingle());
  return Boolean(row);
}

export async function isSlotTaken(startsAt) {
  const row = unwrap(await supabase.from('interviews').select('id').eq('scheduled_at', startsAt).neq('status', 'cancelled').limit(1).maybeSingle());
  return Boolean(row);
}

// Throws the same 422s the booking form already understands. Returns the normalised ISO start time.
export async function assertBookable(userId, { scheduledAt, resumeId }) {
  const startsAt = new Date(scheduledAt).toISOString();

  if (!isBookableSlot(startsAt) || (await isSlotBlocked(startsAt))) {
    throw new ApiError(422, 'That time is not an available slot.', { scheduledAt: 'Pick a time from the slot grid.' });
  }
  if (resumeId) {
    const resume = unwrap(await supabase.from('resumes').select('id').eq('id', resumeId).eq('user_id', userId).maybeSingle());
    if (!resume) throw new ApiError(422, 'That resume was not found.', { resumeId: 'Choose one of your uploaded resumes.' });
  }
  return startsAt;
}

// Validates, then inserts. The partial unique index on scheduled_at is the real guard against double booking:
// when two requests race, the database lets exactly one win and the other gets a 23505, which unwrap() maps to 409.
export async function createBooking(userId, { category, difficulty, scheduledAt, resumeId }) {
  const startsAt = await assertBookable(userId, { scheduledAt, resumeId });
  return unwrap(
    await supabase
      .from('interviews')
      .insert({
        user_id: userId,
        category,
        difficulty,
        scheduled_at: startsAt,
        duration_minutes: env.SESSION_MINUTES,
        resume_id: resumeId ?? null,
      })
      .select(DETAIL_COLUMNS)
      .single(),
    { conflict: 'Someone just booked that slot. Pick another time.' },
  );
}
