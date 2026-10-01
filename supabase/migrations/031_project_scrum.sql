BEGIN;

CREATE TABLE IF NOT EXISTS public.app_project_scrums (
  id uuid PRIMARY KEY,
  project_id bigint NOT NULL REFERENCES public.app_projects(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  member_name varchar(100) NOT NULL,
  scrum_date date NOT NULL,
  completed text NOT NULL CHECK (length(btrim(completed)) BETWEEN 1 AND 10000),
  planned text NOT NULL CHECK (length(btrim(planned)) BETWEEN 1 AND 10000),
  blockers text NOT NULL DEFAULT '' CHECK (length(blockers) <= 10000),
  discussion_note text NOT NULL DEFAULT '' CHECK (length(discussion_note) <= 10000),
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  created_by integer REFERENCES public.app_users(id) ON DELETE SET NULL,
  updated_by integer REFERENCES public.app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id, scrum_date)
);
CREATE INDEX IF NOT EXISTS app_project_scrums_project_date_idx
  ON public.app_project_scrums(project_id, scrum_date DESC);
ALTER TABLE public.app_project_scrums ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_project_scrums FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_project_scrums TO service_role;

INSERT INTO public.app_role_page_permissions(role, page_key, can_view) VALUES
  ('superadmin', 'scrum', true), ('admin', 'scrum', true),
  ('center_head', 'scrum', true), ('hr', 'scrum', true), ('normal', 'scrum', true)
ON CONFLICT (role, page_key) DO NOTHING;

COMMIT;
