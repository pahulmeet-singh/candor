-- Migration 002: profile pictures.
--
-- Run it once: Supabase dashboard → SQL Editor → New query → paste → Run.
-- It only ADDS one nullable column, never changes existing data, and is safe to re-run.
--
-- users.avatar holds the user's profile picture choice:
--   null                          → initials (the default)
--   'preset:<id>'                 → one of the avatars drawn by the website (ids in server/src/config/avatars.js)
--   'upload:<userId>/<uuid>.jpg'  → a photo the user uploaded, stored in the public "avatars" Storage bucket
-- The server creates the "avatars" bucket on boot if it is missing.
alter table public.users add column if not exists avatar text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_avatar_check') then
    alter table public.users add constraint users_avatar_check check (avatar is null or char_length(avatar) <= 200);
  end if;
end $$;
