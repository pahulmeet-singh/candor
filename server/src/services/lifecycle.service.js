import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { completeWithFeedback } from './feedback.service.js';
import { hasCancelReason, sanitizeAnswers } from './interview.service.js';
import { unwrap } from '../utils/db.js';

// Tidies up sessions whose time is over, so every session ends up in the right place:
//  - booked, but nobody started it within SESSION_JOIN_MINUTES of the slot → cancelled ('missed')
//  - started, the clock ran out and the student never pressed Submit → scored by the AI and completed (full
//    scorecard), even if nothing was written: unanswered questions score 0 and still get a model answer.
// Runs every minute on the server (startLifecycleSweep), so it works even when nobody has the page open.
// The same rules apply to every account, demo accounts included.

const MINUTE = 60_000;
const SUBMIT_GRACE_MINUTES = 2; // the open page auto-submits at zero; give it time to arrive before we step in
const MAX_SCORED_PER_RUN = 5; // AI calls are quota-limited: spread a backlog over several runs
const RETRY_AFTER_MINUTES = 10; // after the AI fails on a session, leave it alone for a while instead of retrying every minute
const failedAt = new Map(); // interview id → time of the last failed scoring attempt

// The status filter makes this safe against races: a booking that was started a moment ago is left alone.
export async function cancelMissedBookings(now = Date.now()) {
  const cutoff = new Date(now - env.SESSION_JOIN_MINUTES * MINUTE).toISOString();
  const patch = { status: 'cancelled', ...(hasCancelReason() && { cancel_reason: 'missed' }) };
  return unwrap(await supabase.from('interviews').update(patch).eq('status', 'booked').lt('scheduled_at', cutoff).select('id')).length;
}

export async function finishTimedOutSessions(now = Date.now()) {
  const rows = unwrap(await supabase.from('interviews').select('*').eq('status', 'in_progress').order('started_at').limit(100));
  const timedOut = rows.filter((r) => r.started_at && Date.parse(r.started_at) + (r.duration_minutes + SUBMIT_GRACE_MINUTES) * MINUTE < now);

  let completed = 0;
  for (const row of timedOut) {
    const answers = sanitizeAnswers(row.answers ?? {}, row.questions?.length ?? 0);
    if (completed >= MAX_SCORED_PER_RUN) continue;
    if (now - (failedAt.get(row.id) ?? -Infinity) < RETRY_AFTER_MINUTES * MINUTE) continue;
    try {
      await completeWithFeedback(row, answers);
      failedAt.delete(row.id);
      completed++;
    } catch (err) {
      // 409: the student's own submit won the race; anything else (AI quota, network) is retried later.
      if (err.status !== 409) {
        failedAt.set(row.id, now);
        console.warn(`[sweep] could not score session ${row.id}: ${err.message} (will retry in ${RETRY_AFTER_MINUTES} minutes)`);
      }
    }
  }
  return completed;
}

let running = false;
export async function runLifecycleSweep() {
  if (running) return; // a slow AI call must not let runs pile up
  running = true;
  try {
    const missed = await cancelMissedBookings();
    const completed = await finishTimedOutSessions();
    if (missed || completed) {
      console.log(`[sweep] ${missed} missed booking(s) cancelled, ${completed} timed-out session(s) scored and completed`);
    }
  } catch (err) {
    console.warn(`[sweep] failed: ${err.message}`);
  } finally {
    running = false;
  }
}

export function startLifecycleSweep() {
  runLifecycleSweep();
  return setInterval(runLifecycleSweep, MINUTE).unref();
}
