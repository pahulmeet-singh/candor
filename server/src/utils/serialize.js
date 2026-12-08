import { env } from '../config/env.js';
import { avatarPublicUrl } from '../services/storage.service.js';

// Database rows are snake_case; the API speaks camelCase. These mappers are the only place that knows both,
// and they keep internals (password_hash, storage paths) from ever leaving the server.
const MINUTE = 60_000;
const first = (value) => (Array.isArray(value) ? (value[0] ?? null) : (value ?? null));

export const toUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role ?? 'user',
  targetRole: u.target_role ?? null,
  avatar: toAvatar(u.avatar),
  // How this account signs in. Google-only accounts have no password, so the Profile page hides password changes.
  hasPassword: Boolean(u.password_hash),
  google: Boolean(u.google_sub),
  createdAt: u.created_at,
});

// users.avatar → what the client draws: { type: 'preset', id } | { type: 'upload', url } | null (initials).
export function toAvatar(value) {
  if (!value) return null;
  if (value.startsWith('preset:')) return { type: 'preset', id: value.slice(7) };
  if (value.startsWith('upload:')) return { type: 'upload', url: avatarPublicUrl(value.slice(7)) };
  return null;
}

export const toResume = (r) => ({
  id: r.id,
  fileName: r.file_name,
  sizeBytes: r.size_bytes,
  createdAt: r.created_at,
});

// A booked session can be joined from its slot time until SESSION_JOIN_MINUTES (default 20) after it.
export function sessionWindow(scheduledAt) {
  const start = new Date(scheduledAt).getTime();
  return {
    opensAt: new Date(start).toISOString(),
    closesAt: new Date(start + env.SESSION_JOIN_MINUTES * MINUTE).toISOString(),
  };
}

// True for the demo accounts listed in EARLY_START_EMAILS: they may start a booked session before its slot.
// `user` is req.user ({ id, email } from the signed session token), so a visitor cannot claim it for themselves.
export const canStartEarly = (user) => Boolean(user?.email && env.EARLY_START_EMAILS.includes(user.email.toLowerCase()));

// "early" (before the slot), "open" (can start now) or "closed" (joining time is over), for a booked session.
// `early` = true (demo accounts) opens it before the slot too; the closing time is the same for everyone.
export function joinState(scheduledAt, now = Date.now(), early = false) {
  if (env.ALLOW_ANYTIME_START) return 'open';
  const { opensAt, closesAt } = sessionWindow(scheduledAt);
  if (now < Date.parse(opensAt)) return early ? 'open' : 'early';
  if (now > Date.parse(closesAt)) return 'closed';
  return 'open';
}

// Pass `user` (req.user) so demo accounts see their future sessions as open early.
export function toInterview(row, { detail = false, now = Date.now(), user } = {}) {
  const { opensAt, closesAt } = sessionWindow(row.scheduled_at);
  const early = canStartEarly(user);
  const state = row.status === 'booked' ? joinState(row.scheduled_at, now, early) : null;
  const missed = state === 'closed';
  const resume = first(row.resume);
  const feedback = first(row.feedback);

  const dto = {
    id: row.id,
    category: row.category,
    difficulty: row.difficulty,
    scheduledAt: row.scheduled_at,
    durationMinutes: row.duration_minutes,
    // A booking nobody started in time counts as cancelled straight away; the server sweep also stores that within a minute.
    status: missed ? 'cancelled' : row.status,
    cancelReason: missed ? 'missed' : row.status === 'cancelled' ? (row.cancel_reason ?? null) : null,
    canStart: state === 'open',
    joinState: state, // 'early' | 'open' | 'closed' while booked, otherwise null
    opensAt,
    closesAt,
    joinMinutes: env.SESSION_JOIN_MINUTES,
    earlyStart: early, // demo account: may start before the slot
    startedAt: row.started_at,
    endsAt: row.started_at ? new Date(Date.parse(row.started_at) + row.duration_minutes * MINUTE).toISOString() : null,
    submittedAt: row.submitted_at,
    createdAt: row.created_at,
    resume: resume ? { id: resume.id, fileName: resume.file_name } : null,
    feedback: feedback ? { id: feedback.id, overallScore: Number(feedback.overall_score) } : null,
  };

  if (detail) {
    dto.questions = row.questions ?? [];
    dto.answers = row.answers ?? {};
  }
  return dto;
}

// `interview` (the full row) is passed for the detail view so each AI comment can be shown next to the
// question and the candidate's answer. The list view omits it to stay light.
export function toFeedback(row, interview) {
  const result = row.result ?? {};
  const questions = interview?.questions ?? [];
  const answers = interview?.answers ?? {};
  const meta = interview ?? first(row.interview);

  return {
    id: row.id,
    interviewId: row.interview_id,
    overallScore: Number(row.overall_score),
    model: row.model,
    createdAt: row.created_at,
    scores: result.scores,
    summary: result.summary,
    strengths: result.strengths ?? [],
    weaknesses: result.weaknesses ?? [],
    recommendations: result.recommendations ?? [],
    perQuestion: interview
      ? (result.perQuestion ?? []).map((p) => ({
          ...p,
          question: questions[p.index]?.prompt ?? '',
          topic: questions[p.index]?.topic ?? '',
          answer: answers[p.index] ?? '',
        }))
      : undefined,
    interview: meta ? { category: meta.category, difficulty: meta.difficulty, scheduledAt: meta.scheduled_at } : undefined,
  };
}
