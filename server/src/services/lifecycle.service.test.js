import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory interviews / users / feedbacks with just the query-builder calls the sweep uses.
const db = { interviews: [], users: [], feedbacks: [] };
function query(table) {
  const filters = [];
  let patch = null;
  let insert = null;
  let limit = Infinity;
  const withUser = (r) => (table === 'interviews' ? { ...r, user: db.users.find((u) => u.id === r.user_id) ?? null } : r);
  const run = () => {
    if (insert) {
      if (table === 'feedbacks' && db.feedbacks.some((f) => f.interview_id === insert.interview_id)) return { data: null, error: { code: '23505' } };
      const row = { id: `f${db[table].length + 1}`, ...insert };
      db[table].push(row);
      return { data: [row], error: null };
    }
    const rows = db[table].filter((r) => filters.every((f) => f(r))).slice(0, limit);
    if (patch) rows.forEach((r) => Object.assign(r, patch));
    return { data: rows.map(withUser), error: null };
  };
  const builder = {
    select: () => builder,
    insert: (row) => ((insert = row), builder),
    update: (p) => ((patch = p), builder),
    eq: (col, v) => (filters.push((r) => r[col] === v), builder),
    lt: (col, v) => (filters.push((r) => r[col] < v), builder),
    in: (col, vs) => (filters.push((r) => vs.includes(r[col])), builder),
    order: () => builder,
    limit: (n) => ((limit = n), builder),
    single: async () => {
      const { data, error } = run();
      return { data: data?.[0] ?? null, error };
    },
    then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
  };
  return builder;
}
vi.mock('../config/supabase.js', () => ({ supabase: { from: (table) => query(table) } }));
vi.stubEnv('EARLY_START_EMAILS', 'demo123@gmail.com');

const lifecycle = await import('./lifecycle.service.js');

const MIN = 60_000;
const now = Date.parse('2026-12-06T12:00:00.000Z');
const ago = (minutes) => new Date(now - minutes * MIN).toISOString();
const questions = [{ prompt: 'What is a closure?', topic: 'JS' }, { prompt: 'Explain the event loop.', topic: 'JS' }];

beforeEach(() => {
  db.users = [
    { id: 'u1', email: 'asha@example.com' },
    { id: 'demo', email: 'demo123@gmail.com' },
  ];
  db.feedbacks = [];
  db.interviews = [
    // booked
    { id: 'past', user_id: 'u1', status: 'booked', scheduled_at: ago(60) },
    { id: 'just-opened', user_id: 'u1', status: 'booked', scheduled_at: ago(10) },
    { id: 'future', user_id: 'u1', status: 'booked', scheduled_at: ago(-120) },
    { id: 'demo-past', user_id: 'demo', status: 'booked', scheduled_at: ago(600) },
    // started
    { id: 'ran-out', user_id: 'u1', status: 'in_progress', category: 'frontend', difficulty: 'intermediate', questions, answers: { 0: 'A function plus its scope.' }, started_at: ago(60), duration_minutes: 45 },
    { id: 'ran-out-empty', user_id: 'u1', status: 'in_progress', category: 'frontend', difficulty: 'intermediate', questions, answers: { 0: '   ' }, started_at: ago(60), duration_minutes: 45 },
    { id: 'still-running', user_id: 'u1', status: 'in_progress', category: 'frontend', difficulty: 'intermediate', questions, answers: { 0: 'x' }, started_at: ago(30), duration_minutes: 45 },
    // finished
    { id: 'done', user_id: 'u1', status: 'completed', scheduled_at: ago(3000) },
  ];
});

const statusOf = (id) => db.interviews.find((r) => r.id === id).status;

describe('lifecycle sweep', () => {
  it('cancels bookings nobody started within 20 minutes (demo account included), but not ones still open or upcoming', async () => {
    expect(await lifecycle.cancelMissedBookings(now)).toBe(2);
    expect(statusOf('past')).toBe('cancelled');
    expect(statusOf('demo-past')).toBe('cancelled');
    expect(statusOf('just-opened')).toBe('booked');
    expect(statusOf('future')).toBe('booked');
  });

  it('scores every timed-out session and completes it with a full scorecard, even when nothing was written', async () => {
    expect(await lifecycle.finishTimedOutSessions(now)).toBe(2);

    expect(statusOf('ran-out')).toBe('completed');
    const feedback = db.feedbacks.find((f) => f.interview_id === 'ran-out');
    expect(feedback).toMatchObject({ user_id: 'u1', model: 'mock-fixture' });
    expect(feedback.result.perQuestion).toHaveLength(2); // the same detailed analysis as a normal submit
    expect(db.interviews.find((r) => r.id === 'ran-out').submitted_at).toBeTruthy();

    expect(statusOf('ran-out-empty')).toBe('completed');
    const empty = db.feedbacks.find((f) => f.interview_id === 'ran-out-empty');
    expect(empty.overall_score).toBe(0);
    expect(empty.result.scores).toEqual({ technicalAccuracy: 0, depth: 0, problemSolving: 0, communication: 0, structure: 0 });
    expect(empty.result.perQuestion.every((p) => p.score === 0 && p.betterAnswer)).toBe(true);
    expect(statusOf('still-running')).toBe('in_progress'); // its 45 minutes are not over yet
    expect(statusOf('done')).toBe('completed');
  });

  it('does not score a session twice if the student submitted it at the same moment', async () => {
    db.feedbacks.push({ id: 'f-existing', interview_id: 'ran-out' });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await lifecycle.finishTimedOutSessions(now);
    expect(db.feedbacks.filter((f) => f.interview_id === 'ran-out')).toHaveLength(1);
    expect(console.warn).not.toHaveBeenCalled();
  });
});
