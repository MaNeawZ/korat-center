-- Keep historical evaluations without a position; require a selection for new entries in the app.
ALTER TABLE public.app_employee_evaluations
  ADD COLUMN IF NOT EXISTS employee_position text
  CONSTRAINT app_employee_evaluations_position_check
  CHECK (employee_position IN ('Dev', 'UX/UI', 'Tester', 'BA'));
