ALTER TABLE public.app_employee_resignations
  ADD COLUMN IF NOT EXISTS department varchar(20) NOT NULL DEFAULT 'Dev';

ALTER TABLE public.app_employee_resignations
  DROP CONSTRAINT IF EXISTS app_employee_resignations_department_check;

ALTER TABLE public.app_employee_resignations
  ADD CONSTRAINT app_employee_resignations_department_check
  CHECK (department IN ('Dev', 'BA', 'UX', 'UI', 'DevOp', 'Tester'));
