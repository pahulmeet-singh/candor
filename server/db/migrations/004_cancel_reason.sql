-- Migration 004: why a session was cancelled.
--
-- Run it once: Supabase dashboard → SQL Editor → New query → paste → Run.
-- It only ADDS one nullable column, never changes existing data, and is safe to re-run.
-- (The app works without it; the reason is then simply not shown.)
--
-- interviews.cancel_reason
--   'user'        the student cancelled it
--   'missed'      nobody started it within 20 minutes of the slot time (cancelled automatically)
--   'unanswered'  it was started but time ran out with no answers (cancelled automatically)
alter table public.interviews add column if not exists cancel_reason text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'interviews_cancel_reason_check') then
    alter table public.interviews add constraint interviews_cancel_reason_check
      check (cancel_reason is null or cancel_reason in ('user', 'missed', 'unanswered'));
  end if;
end $$;
