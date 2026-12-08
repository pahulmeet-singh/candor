-- Migration 003: "Continue with Google".
--
-- Run it once: Supabase dashboard → SQL Editor → New query → paste → Run.
-- It never changes existing data and is safe to re-run.
--
-- users.google_sub   Google's permanent id for the account (the "sub" claim of its ID token). Once set, the user is
--                    found by this id, so changing the email on the Google side does not lock them out.
-- users.password_hash  becomes optional: people who only ever signed in with Google have no password.
alter table public.users add column if not exists google_sub text;
create unique index if not exists users_google_sub_key on public.users (google_sub) where google_sub is not null;
alter table public.users alter column password_hash drop not null;
