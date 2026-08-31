ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS username varchar(50);

UPDATE public.app_users
SET username = 'user_' || id::text
WHERE username IS NULL OR btrim(username) = '';

ALTER TABLE public.app_users
  ALTER COLUMN username SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS app_users_username_lower_key
  ON public.app_users (lower(username));

COMMENT ON COLUMN public.app_users.username IS
  'ชื่อผู้ใช้สำหรับเข้าสู่ระบบ ค่าเริ่มต้นของบัญชีเดิมคือ user_<id>';
