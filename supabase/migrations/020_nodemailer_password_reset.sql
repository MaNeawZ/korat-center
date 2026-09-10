-- Run before deploying the Nodemailer password-reset feature.
-- Works both after rolling back 019 and when the old 019 objects still exist.
BEGIN;

ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS session_version integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.app_password_reset_requests (
  email_hash text PRIMARY KEY,
  requested_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.app_password_reset_tokens (
  user_id integer PRIMARY KEY REFERENCES public.app_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  email text NOT NULL,
  password_hash_at_issue text NOT NULL,
  expires_at timestamptz NOT NULL
);
ALTER TABLE public.app_password_reset_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_password_reset_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_password_reset_requests, public.app_password_reset_tokens FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.request_password_reset(p_email text, p_email_hash text, p_token_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_claim text;
  v_user public.app_users%ROWTYPE;
BEGIN
  DELETE FROM public.app_password_reset_requests WHERE requested_at < now() - interval '1 day';
  INSERT INTO public.app_password_reset_requests(email_hash, requested_at)
  VALUES (p_email_hash, now())
  ON CONFLICT (email_hash) DO UPDATE SET requested_at = EXCLUDED.requested_at
    WHERE public.app_password_reset_requests.requested_at <= now() - interval '5 minutes'
  RETURNING email_hash INTO v_claim;
  IF v_claim IS NULL THEN RETURN NULL; END IF;

  -- Match historical mixed-case emails, but never select an ambiguous account.
  IF (SELECT count(*) FROM public.app_users WHERE lower(email) = lower(p_email)) <> 1 THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_user FROM public.app_users WHERE lower(email) = lower(p_email) FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.app_password_reset_tokens(user_id, token_hash, email, password_hash_at_issue, expires_at)
  VALUES (v_user.id, p_token_hash, v_user.email, v_user.password_hash, now() + interval '30 minutes')
  ON CONFLICT (user_id) DO UPDATE SET
    token_hash = EXCLUDED.token_hash, email = EXCLUDED.email,
    password_hash_at_issue = EXCLUDED.password_hash_at_issue, expires_at = EXCLUDED.expires_at;
  RETURN v_user.email;
END;
$$;

-- Opening an email link only checks the token; mail scanners cannot consume it.
CREATE OR REPLACE FUNCTION public.is_password_reset_valid(p_token_hash text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.app_password_reset_tokens t
    JOIN public.app_users u ON u.id = t.user_id
    WHERE t.token_hash = p_token_hash AND t.expires_at > now()
      AND t.email = u.email AND t.password_hash_at_issue = u.password_hash
  );
$$;

-- Lock the user before the token, matching request_password_reset's lock order.
-- Password update, session revocation, and token consumption are atomic.
CREATE OR REPLACE FUNCTION public.consume_password_reset(p_token_hash text, p_password_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user_id integer;
  v_user public.app_users%ROWTYPE;
  v_token public.app_password_reset_tokens%ROWTYPE;
BEGIN
  SELECT user_id INTO v_user_id FROM public.app_password_reset_tokens WHERE token_hash = p_token_hash;
  IF v_user_id IS NULL THEN RETURN false; END IF;
  SELECT * INTO v_user FROM public.app_users WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT * INTO v_token FROM public.app_password_reset_tokens WHERE user_id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_token.token_hash IS DISTINCT FROM p_token_hash OR v_token.expires_at <= now()
    OR v_token.email IS DISTINCT FROM v_user.email
    OR v_token.password_hash_at_issue IS DISTINCT FROM v_user.password_hash THEN
    RETURN false;
  END IF;
  UPDATE public.app_users SET password_hash = p_password_hash,
    session_version = session_version + 1, updated_at = now() AT TIME ZONE 'UTC'
    WHERE id = v_user_id;
  DELETE FROM public.app_password_reset_tokens WHERE user_id = v_user_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.request_password_reset(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_password_reset_valid(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_password_reset(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_password_reset(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_password_reset_valid(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_password_reset(text, text) TO service_role;
COMMIT;
