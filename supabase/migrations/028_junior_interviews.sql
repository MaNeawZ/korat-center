BEGIN;

CREATE TABLE IF NOT EXISTS public.app_junior_interviews (
  id uuid PRIMARY KEY,
  candidate_name varchar(150) NOT NULL CHECK (length(btrim(candidate_name)) > 0),
  candidate_code varchar(60) NOT NULL DEFAULT '',
  role varchar(20) NOT NULL CHECK (role IN ('frontend', 'backend', 'fullstack')),
  interview_date date NOT NULL,
  interviewer varchar(150) NOT NULL,
  decision varchar(20) NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending', 'pass', 'hold', 'reject')),
  score numeric(5,2) CHECK (score BETWEEN 0 AND 100),
  document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object'),
  question_snapshot jsonb NOT NULL CHECK (jsonb_typeof(question_snapshot) = 'array'),
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  created_by integer REFERENCES public.app_users(id) ON DELETE SET NULL,
  updated_by integer REFERENCES public.app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS app_junior_interviews_date_idx ON public.app_junior_interviews (interview_date DESC, created_at DESC);
ALTER TABLE public.app_junior_interviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_junior_interviews FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_junior_interviews TO service_role;

-- Start with the existing evaluation audience, including explicit user overrides.
-- Page access grants committee members permission to read and manage interviews.
INSERT INTO public.app_role_page_permissions (role, page_key, can_view)
SELECT role, 'interviews', can_view FROM public.app_role_page_permissions WHERE page_key = 'evaluations'
ON CONFLICT (role, page_key) DO NOTHING;
INSERT INTO public.app_user_page_permissions (user_id, page_key, can_view)
SELECT user_id, 'interviews', can_view FROM public.app_user_page_permissions WHERE page_key = 'evaluations'
ON CONFLICT (user_id, page_key) DO NOTHING;

COMMIT;
