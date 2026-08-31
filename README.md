# Supabase User CRUD

โปรเจกต์ Next.js App Router สำหรับ CRUD ตาราง `public.app_users` และพร้อม deploy บน Vercel

ระบบมีหน้าเข้าสู่ระบบและสิทธิ์ 3 ระดับ: `superadmin`, `admin`, `normal`

## ตั้งค่า Supabase

1. เปิด SQL Editor ใน Supabase และรันไฟล์ `supabase/schema.sql`
2. คัดลอก `.env.example` เป็น `.env.local`
3. ใส่ Project URL และ Secret key จาก Supabase Project Settings > API Keys
4. โปรเจกต์รุ่นเก่าสามารถใช้ `SUPABASE_SERVICE_ROLE_KEY` แทน `SUPABASE_SECRET_KEY` ได้
5. ห้ามนำ Secret key ไปใช้ใน client component หรือเติม prefix `NEXT_PUBLIC_`

หากมีตาราง `app_users` อยู่แล้ว ให้รัน `supabase/migrations/001_add_roles_and_profile_image.sql`
จากนั้นกำหนดผู้ใช้คนแรกเป็น `superadmin` ตามตัวอย่างท้าย migration

## เริ่มใช้งาน

```bash
npm install
npm run dev
```

## Deploy บน Vercel

Import repository เข้า Vercel แล้วเพิ่ม Environment Variables สองตัวตาม `.env.example` จากนั้น deploy ได้ทันที
/dashboard/resigned-employees