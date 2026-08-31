CREATE INDEX IF NOT EXISTS app_leave_records_attendance_date_idx
  ON public.app_leave_records(attendance_date DESC);

CREATE INDEX IF NOT EXISTS app_leave_records_type_date_idx
  ON public.app_leave_records(leave_type_code, attendance_date DESC);
