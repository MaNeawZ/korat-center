ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS role varchar(20) NOT NULL DEFAULT 'normal';

ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS image_b64 text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'app_users_role_check'
  ) THEN
    ALTER TABLE public.app_users
      ADD CONSTRAINT app_users_role_check
      CHECK (role IN ('superadmin', 'admin', 'normal'));
  END IF;
END $$;

-- แก้อีเมลด้านล่างเป็นบัญชีแรกที่จะใช้ดูแลระบบ แล้วรันแยกต่างหาก
-- UPDATE public.app_users SET role = 'superadmin' WHERE email = 'you@example.com';
