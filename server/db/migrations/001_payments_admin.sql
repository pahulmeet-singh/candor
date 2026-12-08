-- Migration 001: user roles (admin portal), Razorpay payments, admin-blocked slots.
--
-- Run it once AFTER schema.sql: Supabase dashboard → SQL Editor → New query → paste → Run.
-- It only ADDS things (a column and two tables), never drops or changes existing data, and is safe to re-run.
-- (A fresh install can skip this file: schema.sql already contains the same statements at the bottom.)

-- ── users.role ──────────────────────────────────────────────────────────────
-- Every existing account becomes a normal 'user'. Make someone an admin with:
--   update public.users set role = 'admin' where lower(email) = lower('you@example.com');
alter table public.users add column if not exists role text not null default 'user';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_role_check') then
    alter table public.users add constraint users_role_check check (role in ('user', 'admin'));
  end if;
end $$;

-- ── payments ────────────────────────────────────────────────────────────────
-- One row per Razorpay order. The booking the student chose is kept in `booking` until the payment is verified;
-- only then is the interview row created and linked through interview_id.
create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid        not null references public.users (id) on delete cascade,
  interview_id        uuid        references public.interviews (id) on delete set null,
  razorpay_order_id   text        not null unique,
  razorpay_payment_id text        unique,
  amount_paise        integer     not null check (amount_paise > 0),   -- ₹20 = 2000 paise
  currency            text        not null default 'INR',
  status              text        not null default 'created' check (status in ('created', 'paid', 'failed', 'refund_due', 'refunded')),
  booking             jsonb       not null,                           -- { category, difficulty, scheduledAt, resumeId }
  note                text,
  created_at          timestamptz not null default now(),
  paid_at             timestamptz
);
create index if not exists payments_user_idx on public.payments (user_id, created_at desc);
create index if not exists payments_created_idx on public.payments (created_at desc);

-- ── blocked_slots ───────────────────────────────────────────────────────────
-- Slots are generated from working hours (see slot.service.js). An admin can take individual slots out of
-- the grid (a holiday, a maintenance window); a row here means "nobody can book this start time".
create table if not exists public.blocked_slots (
  starts_at  timestamptz primary key,
  reason     text check (char_length(reason) <= 120),
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.payments      enable row level security;
alter table public.blocked_slots enable row level security;
grant all on public.payments, public.blocked_slots to service_role;
