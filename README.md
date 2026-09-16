# Supabase User CRUD

## ตำแหน่งในผลประเมินพนักงานใหม่

- รัน `supabase/migrations/025_employee_evaluation_position.sql` ใน Supabase SQL Editor หลัง migration 003 และก่อน deploy โค้ดนี้
- รายการใหม่ต้องเลือกตำแหน่ง Dev, UX/UI, Tester หรือ BA โดยแสดงตำแหน่งในประวัติการประเมินด้วย รายการเดิมแสดง “ยังไม่ระบุ”
- ทดสอบด้วย `node --test tests/evaluation-position.test.mjs`

## ผังที่นั่ง 3 โซน

- รัน `supabase/migrations/023_seating_plan.sql` ใน Supabase SQL Editor หลัง migration 011 ก่อนใช้งานหน้าใหม่
- เปิดเมนู **ผังที่นั่ง** หรือ `/dashboard/seating` มีโซน A 68, B 51 และ C 20 ที่นั่ง รวม 139 ที่นั่ง วาดโต๊ะและเก้าอี้เป็น SVG ตามพิกัดในภาพอ้างอิง: A มี 4 กลุ่ม × 17, B มี 3 กลุ่ม × 17, C มี 5 แถว × 4 โดยไม่ใช้สีเขียวจากภาพเดิม ที่นั่งว่างเป็นสีขาว และเปลี่ยนเป็นสีเขียวเฉพาะเมื่อมีข้อมูลผู้ที่นั่งในฐานข้อมูล เปิด–ปิดหมายเลขและเลือกโซนหรือใช้ปุ่มซูมได้
- คลิกที่นั่งเพื่อพิมพ์ชื่อเองหรือเลือกพนักงานปัจจุบัน ใส่หมายเหตุ แก้ไข และคืนที่นั่งได้ ข้อมูลบันทึกใน Supabase และค้นหาได้ข้ามโซนด้วยชื่อ ชื่อเล่น รหัสพนักงาน รหัสที่นั่ง หรือหมายเหตุ
- พนักงานที่เลือกจากรายชื่อมีที่นั่งได้คนละหนึ่งที่ หากต้องการย้ายให้คืนที่นั่งเดิมก่อน ส่วนชื่อที่พิมพ์เองอาจซ้ำกันได้
- สิทธิ์ดูหน้าเริ่มต้นตามหน้า “ข้อมูลพนักงาน” รวมข้อยกเว้นรายบุคคล ปรับแยกได้ใน “กำหนดสิทธิ์” ผู้แก้ไขต้องมีสิทธิ์ดูหน้าและเป็น `superadmin`, `hr`, `center_head` หรือเจ้าของระบบ
- ตั้งค่าโซนเพื่อเปลี่ยนชื่อและจำนวนที่นั่ง 1–200 ได้ ที่นั่งที่เพิ่มเกินผังหลักจะแสดงเป็นรายการใต้ผัง การลดจำนวนจะนำที่นั่งว่างท้ายโซนออกเท่านั้น และระบบจะปฏิเสธการบันทึกทับข้อมูลที่ผู้อื่นแก้ไขระหว่างเปิดฟอร์ม
- ทดสอบด้วย `node --test tests/seating.test.mjs` (ใช้ฐานข้อมูลจำลองในเครื่อง ไม่แก้ไข Supabase จริง)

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

## ลืมรหัสผ่านผ่าน Gmail / Nodemailer

1. รัน `supabase/migrations/020_nodemailer_password_reset.sql` ใน Supabase SQL Editor **ก่อน deploy โค้ดนี้** ใช้ไฟล์นี้ได้ทั้งหลัง rollback 019 และกรณีที่ยังมีตารางจาก 019 อยู่ ไม่ต้องรัน 019 ซ้ำ และอย่ารัน rollback 019 หลังเปิดใช้ระบบใหม่นี้
2. เปิด 2-Step Verification ของบัญชี Google ผู้ส่ง แล้วสร้าง [App Password](https://support.google.com/accounts/answer/185833?hl=en) สำหรับแอปนี้
3. ตั้งค่าต่อไปนี้ใน `.env.local` และ Environment Variables ของ hosting:

```dotenv
APP_URL=https://your-domain.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your-account@gmail.com
SMTP_PASS=your-16-character-app-password
SMTP_FROM=your-account@gmail.com
```

`SMTP_PASS` ใช้ App Password 16 ตัวอักษรโดยไม่ใส่ช่องว่าง เก็บค่านี้เฉพาะฝั่ง server ส่วน `SMTP_FROM` เว้นว่างได้เพื่อใช้ `SMTP_USER` เครื่องพัฒนาใช้ `APP_URL=http://localhost:3000` ได้ แต่ตอน deploy ต้องเปลี่ยนเป็นโดเมน HTTPS จริงของเว็บ Gmail ใช้พอร์ต 465 แบบ TLS; โค้ดรองรับพอร์ต 587 แบบบังคับ STARTTLS ด้วย ([เอกสาร Nodemailer](https://nodemailer.com/guides/using-gmail))

4. Restart/deploy แล้วเปิด `/forgot-password` หรือคลิก “ลืมรหัสผ่าน?” ในหน้า Login ทดสอบด้วยอีเมลของบัญชีทดสอบที่คุณควบคุม ตรวจ Inbox และ Spam

ลิงก์หมดอายุใน 30 นาที ใช้ได้ครั้งเดียว ขอใหม่ได้ทุก 5 นาทีต่ออีเมล และลิงก์ใหม่แทนที่ลิงก์เดิม ฐานข้อมูลเก็บเฉพาะ SHA-256 ของ token สุ่ม 32 ไบต์ การเปิดลิงก์ไม่ใช้ token จนกว่าจะบันทึกรหัสผ่านสำเร็จ การเปลี่ยนรหัสผ่าน การยกเลิก session เดิม และการใช้ token เกิดใน transaction เดียวกัน ลิงก์ใช้ไม่ได้ถ้าอีเมลหรือรหัสผ่านเปลี่ยนหลังส่งคำขอ

ระบบตอบข้อความเหมือนกันทั้งอีเมลที่มีบัญชีและไม่มีบัญชี ส่ง SMTP หลังตอบคำขอผ่าน Next.js `after` และตั้ง `maxDuration=60` เมื่อ SMTP ล้มเหลวจะลบ token นั้นและบันทึก `Password reset SMTP delivery failed` โดยไม่บันทึกอีเมล/Token/รหัสผ่านใน log ผู้ใช้ขอใหม่ได้หลัง 5 นาที หากส่งไม่ได้ ให้ตรวจ App Password, SMTP ที่ hosting อนุญาต และ server log ข้อจำกัดการขอซ้ำเป็นรายอีเมล หากเปิดใช้งานสาธารณะสามารถเพิ่ม rate limit ตาม IP ที่ hosting ได้

รันทดสอบด้วย `npm run test:password-reset` การทดสอบใช้ฐานข้อมูล PostgreSQL ในหน่วยความจำและจำลองการส่งอีเมล ไม่ส่งอีเมลจริง

## เริ่มเซิร์ฟเวอร์

```bash
npm install
npm run dev
```

## Deploy บน Vercel

Import repository เข้า Vercel แล้วเพิ่ม Environment Variables สองตัวตาม `.env.example` จากนั้น deploy ได้ทันที
/dashboard/resigned-employees

## ผู้รับผิดชอบหลายคนในงานเดียว

รัน `supabase/migrations/024_multiple_task_assignees.sql` ใน Supabase SQL Editor ก่อน deploy โค้ดนี้ (หลัง migration 018 และ 021) ระบบจะคัดลอกผู้รับผิดชอบเดิมไปยังตารางใหม่โดยอัตโนมัติ และบันทึกงานกับรายชื่อผู้รับผิดชอบทั้งหมดใน transaction เดียวผ่าน `save_project_task` ที่เรียกได้เฉพาะฝั่ง server

ในฟอร์มเพิ่ม/แก้ไขงาน ให้ติ๊กสมาชิกได้หลายคน ถ้าไม่เลือกใครจะแสดง “รอผู้รับผิดชอบ” ผู้รับผิดชอบทุกคนจะเห็นงานใน “งานของฉัน” แก้ไข/ลบงานได้ รับแจ้งเตือนในเว็บ และถูกแท็กใน Discord ถ้ามี Discord User ID งาน Done จะไม่แสดงในกระดิ่งแจ้งเตือน

## ประเภทงาน Defect

รัน `supabase/migrations/021_add_defect_work_type.sql` ใน Supabase SQL Editor ก่อนใช้ประเภทงาน Defect (หลัง migration 012) เพื่อให้ฐานข้อมูลรองรับทั้งการเพิ่มและแก้ไขงานประเภทนี้ โดยยังเก็บประเภทงานเดิมไว้ครบ

## แท็กผู้รับผิดชอบใน Discord

สำหรับงานที่ยังไม่มอบหมาย ให้รัน `supabase/migrations/018_unassigned_project_tasks.sql` ก่อน deploy แล้วเลือก “รอผู้รับผิดชอบ” ในฟอร์มงานได้ ตารางและ Discord จะแสดงข้อความนี้โดยไม่แท็กใคร ช่องว่างยังถือว่าเลือกไม่ครบและบันทึกไม่ได้

รัน `supabase/migrations/017_user_discord_id.sql` ใน Supabase SQL Editor ก่อน deploy จากนั้นเปิดหน้าแก้ไขผู้ใช้ใน `/dashboard` แล้วกรอก Discord User ID (ตัวเลข 17–20 หลัก ไม่ใช่ชื่อบัญชี) หรือกรอกตอนเพิ่มผู้ใช้ใหม่ได้

คัดลอก ID จาก Discord โดยเปิด Settings → Advanced → Developer Mode แล้วคลิกขวาที่ผู้ใช้ → Copy User ID เมื่อเพิ่มหรือแก้ไขงาน ระบบจะแท็กผู้รับผิดชอบในข้อความและการ์ด Discord โดยอนุญาต mention เฉพาะ ID ของผู้รับผิดชอบ หากเว้นว่างจะแสดงชื่ออย่างเดียว ผู้รับผิดชอบควรเข้าถึงช่องของโปรเจกต์ได้ การแจ้งเตือนขึ้นอยู่กับการตั้งค่า Discord ของผู้รับด้วย

## Top การลาป่วย

เปิด `/dashboard/leave-records/top-sick` หรือเมนู “Top การลาป่วย” เพื่อดู Top 10 ตามจำนวนวันและจำนวนครั้ง เลือกปี ค.ศ. ได้ โดยค่าเริ่มต้นเป็นปีปัจจุบันตามเวลาไทย กรองเฉพาะวันที่ลา (`attendance_date`) ภายในปีที่เลือกและชื่อประเภทที่ขึ้นต้นด้วย “ลาป่วย” รวมวันจาก `count_leave` และนับแต่ละรายการเป็น 1 ครั้ง เมื่อคะแนนเท่ากันจะเรียงด้วยอีกตัวชี้วัด แล้วตามรหัสพนักงาน

รัน `supabase/migrations/022_top_sick_leave_permissions.sql` เพื่อเพิ่มสิทธิ์หน้าใหม่ตามสิทธิ์ “ภาพรวมการลา” เดิมทั้งระดับบทบาทและรายบุคคล จากนั้นปรับสิทธิ์แยกได้ในหน้า “กำหนดสิทธิ์”

ทดสอบการกรองปีและจัดอันดับด้วย `node --test tests/sick-leave-ranking.test.mjs`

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
