BEGIN;

CREATE TABLE IF NOT EXISTS public.app_black_room_records (
  id uuid PRIMARY KEY,
  employee_id varchar(100) REFERENCES public.app_employees(id) ON UPDATE CASCADE ON DELETE SET NULL,
  employee_code varchar(100) NOT NULL,
  employee_name varchar(250) NOT NULL,
  employee_position varchar(250) NOT NULL,
  meeting_date date NOT NULL,
  meeting_time time without time zone NOT NULL,
  kind varchar(20) NOT NULL CHECK (kind IN ('inquiry', 'warning', 'follow_up')),
  topic varchar(200) NOT NULL CHECK (length(btrim(topic)) > 0),
  conducted_by varchar(150) NOT NULL CHECK (length(btrim(conducted_by)) > 0),
  details text NOT NULL CHECK (length(btrim(details)) BETWEEN 1 AND 20000),
  employee_response text NOT NULL DEFAULT '' CHECK (length(employee_response) <= 20000),
  agreement text NOT NULL DEFAULT '' CHECK (length(agreement) <= 20000),
  follow_up_date date,
  status varchar(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  created_by integer REFERENCES public.app_users(id) ON DELETE SET NULL,
  updated_by integer REFERENCES public.app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (follow_up_date IS NULL OR follow_up_date >= meeting_date)
);
CREATE INDEX IF NOT EXISTS app_black_room_employee_date_idx
  ON public.app_black_room_records(employee_code, meeting_date DESC);
CREATE INDEX IF NOT EXISTS app_black_room_date_idx
  ON public.app_black_room_records(meeting_date DESC, meeting_time DESC);
ALTER TABLE public.app_black_room_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_black_room_records FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_black_room_records TO service_role;

-- Heads must be explicitly granted access through the permissions page.
INSERT INTO public.app_role_page_permissions(role, page_key, can_view) VALUES
  ('superadmin', 'black_room', true), ('admin', 'black_room', true),
  ('center_head', 'black_room', false), ('hr', 'black_room', false),
  ('normal', 'black_room', false)
ON CONFLICT (role, page_key) DO NOTHING;

COMMIT;
