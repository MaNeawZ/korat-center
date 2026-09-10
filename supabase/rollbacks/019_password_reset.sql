-- Roll back migration 019_password_reset.sql.
-- Deploy the application without password-reset/session_version references first.
-- Run this file in the Supabase SQL Editor.
-- Removes reset tokens and request history; preserves users and current passwords.
-- Passwords already changed through a reset cannot be restored by this rollback.

BEGIN;

DROP FUNCTION IF EXISTS public.request_password_reset(text, text, text);
DROP FUNCTION IF EXISTS public.consume_password_reset(text, text);

DROP TABLE IF EXISTS public.app_password_reset_tokens;
DROP TABLE IF EXISTS public.app_password_reset_requests;

ALTER TABLE public.app_users DROP COLUMN IF EXISTS session_version;

COMMIT;
