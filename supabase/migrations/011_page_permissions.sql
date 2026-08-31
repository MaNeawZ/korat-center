CREATE TABLE IF NOT EXISTS public.app_role_page_permissions (
  role varchar(20) NOT NULL,
  page_key varchar(50) NOT NULL,
  can_view boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role, page_key)
);

CREATE TABLE IF NOT EXISTS public.app_user_page_permissions (
  user_id integer NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  page_key varchar(50) NOT NULL,
  can_view boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, page_key)
);

ALTER TABLE public.app_role_page_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_user_page_permissions ENABLE ROW LEVEL SECURITY;

INSERT INTO public.app_role_page_permissions (role, page_key, can_view)
VALUES
  ('superadmin','users',true), ('superadmin','project_tasks',true),
  ('superadmin','evaluations',true), ('superadmin','employees',true),
  ('superadmin','resigned_employees',true), ('superadmin','resignations',true),
  ('superadmin','leave_dashboard',true), ('superadmin','employee_leave_history',true),
  ('superadmin','leave_import',true), ('superadmin','projects',false),
  ('superadmin','private_log',false),
  ('admin','users',true), ('admin','project_tasks',true),
  ('admin','projects',false), ('admin','private_log',false),
  ('admin','evaluations',false), ('admin','employees',false),
  ('admin','resigned_employees',false), ('admin','resignations',false),
  ('admin','leave_dashboard',false), ('admin','employee_leave_history',false),
  ('admin','leave_import',false),
  ('hr','project_tasks',true), ('hr','evaluations',true), ('hr','employees',true),
  ('hr','resigned_employees',true), ('hr','resignations',true),
  ('hr','leave_dashboard',true), ('hr','employee_leave_history',true),
  ('hr','leave_import',true), ('hr','users',false), ('hr','projects',false),
  ('hr','private_log',false),
  ('center_head','project_tasks',true), ('center_head','evaluations',true),
  ('center_head','employees',true), ('center_head','resigned_employees',true),
  ('center_head','resignations',true), ('center_head','leave_dashboard',true),
  ('center_head','employee_leave_history',true), ('center_head','leave_import',true),
  ('center_head','users',false), ('center_head','projects',false),
  ('center_head','private_log',false),
  ('normal','project_tasks',true), ('normal','users',false),
  ('normal','projects',false), ('normal','private_log',false),
  ('normal','evaluations',false), ('normal','employees',false),
  ('normal','resigned_employees',false), ('normal','resignations',false),
  ('normal','leave_dashboard',false), ('normal','employee_leave_history',false),
  ('normal','leave_import',false)
ON CONFLICT (role, page_key) DO NOTHING;
