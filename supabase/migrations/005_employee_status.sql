ALTER TABLE public.app_employees
  ADD COLUMN IF NOT EXISTS status varchar(20) NOT NULL DEFAULT 'active';

ALTER TABLE public.app_employees
  DROP CONSTRAINT IF EXISTS app_employees_status_check;

ALTER TABLE public.app_employees
  ADD CONSTRAINT app_employees_status_check
  CHECK (status IN ('active', 'resigned'));

CREATE INDEX IF NOT EXISTS app_employees_status_idx
  ON public.app_employees(status);
