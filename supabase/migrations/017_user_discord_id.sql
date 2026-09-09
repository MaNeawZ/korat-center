-- Run before deploying the Discord assignee mentions feature.
-- Store as text: Discord snowflakes exceed JavaScript's safe integer range.
ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS discord_user_id varchar(20)
  CHECK (discord_user_id ~ '^[0-9]{17,20}$');
