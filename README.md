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

## แท็กผู้รับผิดชอบใน Discord

สำหรับงานที่ยังไม่มอบหมาย ให้รัน `supabase/migrations/018_unassigned_project_tasks.sql` ก่อน deploy แล้วเลือก “รอผู้รับผิดชอบ” ในฟอร์มงานได้ ตารางและ Discord จะแสดงข้อความนี้โดยไม่แท็กใคร ช่องว่างยังถือว่าเลือกไม่ครบและบันทึกไม่ได้

รัน `supabase/migrations/017_user_discord_id.sql` ใน Supabase SQL Editor ก่อน deploy จากนั้นเปิดหน้าแก้ไขผู้ใช้ใน `/dashboard` แล้วกรอก Discord User ID (ตัวเลข 17–20 หลัก ไม่ใช่ชื่อบัญชี) หรือกรอกตอนเพิ่มผู้ใช้ใหม่ได้

คัดลอก ID จาก Discord โดยเปิด Settings → Advanced → Developer Mode แล้วคลิกขวาที่ผู้ใช้ → Copy User ID เมื่อเพิ่มหรือแก้ไขงาน ระบบจะแท็กผู้รับผิดชอบในข้อความและการ์ด Discord โดยอนุญาต mention เฉพาะ ID ของผู้รับผิดชอบ หากเว้นว่างจะแสดงชื่ออย่างเดียว ผู้รับผิดชอบควรเข้าถึงช่องของโปรเจกต์ได้ การแจ้งเตือนขึ้นอยู่กับการตั้งค่า Discord ของผู้รับด้วย

## Developer Portfolio

### รูปภาพผลงาน

รัน `supabase/migrations/016_portfolio_blur_level.sql` หลัง migration 015 เพื่อปรับระดับความเบลอ 0–40 ต่อรูป (0 = ไม่เบลอ) เลื่อนแถบเพื่อดูตัวอย่างแล้วกด “บันทึกความเบลอ” เพื่อเผยแพร่ค่าใหม่ รูปที่เคยเปิดเบลอจะเริ่มที่ระดับ 18

รัน `supabase/migrations/015_portfolio_image_blur.sql` เพื่อเปิดใช้ช่อง “เบลอรูป” ใต้รูปแต่ละรูปใน `/dashboard/portfolio` เลือกหรือยกเลิกได้แยกรูปและบันทึกทันที หน้า `/portfolio` จะแสดงเอฟเฟกต์เบลอทั้ง Carousel และภาพใหญ่ การเบลอเป็นเอฟเฟกต์แสดงผลด้วย CSS ไม่ได้แก้ไฟล์ต้นฉบับหรือป้องกันการเข้าถึงไฟล์ผ่าน URL

รัน `supabase/migrations/014_portfolio_images.sql` หลัง migration 013 เพื่อสร้างตารางรูปและ public Storage bucket `portfolio-images` จากนั้นบันทึกโปรเจกต์แล้วเลือกแนบรูปในรายการผลงานได้หลายไฟล์และเพิ่มได้เรื่อย ๆ โดยไม่กำหนดจำนวนสูงสุด รองรับ JPG, PNG, WebP รูปละไม่เกิน 3 MB อัปโหลดทีละไฟล์และบันทึกทันที พร้อมแจ้งไฟล์ที่ล้มเหลวแยกรายการ รูปทั้งหมดเป็นสาธารณะตามหน้า Portfolio และยังขึ้นกับโควตา Storage ของ Supabase เจ้าของสามารถนำรูปออกได้โดยไม่ต้องบันทึกฟอร์มอีกครั้ง

- เปิด `/portfolio` เพื่อดูผลงานได้โดยไม่ต้องเข้าสู่ระบบ
- รัน `supabase/migrations/013_portfolio.sql` ใน Supabase SQL Editor ก่อนใช้งาน (ทั้งฐานข้อมูลใหม่และฐานข้อมูลเดิม)
- กด “เข้าสู่ระบบ” จากหน้า Portfolio แล้วระบบจะพากลับมาหน้าเดิมหลังล็อกอิน
- บัญชีเจ้าของ `maneawz` (กำหนดใน `src/lib/access.ts`) สามารถเพิ่มและแก้ไขผลงานได้ โดยตรวจสอบบัญชีจากฐานข้อมูลก่อนบันทึกทุกครั้ง
- หลังล็อกอินด้วยบัญชี `MaNeawZ` (ไม่แยกตัวพิมพ์ใหญ่–เล็ก) จะเห็นเมนู “จัดการ Portfolio” ไปยัง `/dashboard/portfolio` สำหรับเพิ่มและแก้ไขผลงาน บัญชีอื่นไม่สามารถเข้าหน้านี้ได้
- รองรับชื่อ รายละเอียด เทคโนโลยี ลิงก์ Demo และ Source code; ข้อมูลผลงานแยกจากโปรเจกต์ภายในทีม
