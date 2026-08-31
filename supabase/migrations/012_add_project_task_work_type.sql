ALTER TABLE public.app_project_tasks
  ADD COLUMN IF NOT EXISTS work_type varchar(20) NOT NULL DEFAULT 'feature';

ALTER TABLE public.app_project_tasks
  DROP CONSTRAINT IF EXISTS app_project_tasks_work_type_check;

ALTER TABLE public.app_project_tasks
  ADD CONSTRAINT app_project_tasks_work_type_check
  CHECK (work_type IN ('feature', 'fix_code', 'edit_data', 'optimize', 'etc'));
