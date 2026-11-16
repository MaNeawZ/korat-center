-- Run after 027_evaluation_questions.sql. Preserve existing questions and edits.
BEGIN;

ALTER TABLE public.app_evaluation_questions
  DROP CONSTRAINT IF EXISTS app_evaluation_questions_group_id_check;
ALTER TABLE public.app_evaluation_questions
  ADD CONSTRAINT app_evaluation_questions_group_id_check
  CHECK (group_id IN ('dev-7-1', 'dev-7-2', 'dev-7-3', 'dev-7-4', 'dev-7-5', 'dev-7-6', 'dev-15-1', 'dev-15-2', 'dev-30-1', 'dev-30-2', 'dev-90-1', 'dev-90-2', 'dev-common'));

INSERT INTO public.app_evaluation_questions (id, group_id, text, guidance, sort_order)
VALUES
  ('dev-7-3-1', 'dev-7-3', 'Local Storage คืออะไร ใช้เก็บข้อมูลอะไรได้บ้าง?', 'เป็นพื้นที่เก็บข้อมูลฝั่ง Browser แบบ Key-Value ข้อมูลไม่หายเมื่อ Refresh หรือปิด Browser ตามปกติ แต่ JavaScript บนหน้าเว็บสามารถเข้าถึงได้', 1),
  ('dev-7-3-2', 'dev-7-3', 'Local Storage กับ Session Storage ต่างกันอย่างไร?', 'Local Storage เก็บข้อมูลข้ามการปิดและเปิด Browser ได้ ส่วน Session Storage จะผูกกับ Page Session ของแท็บนั้น และโดยทั่วไปจะถูกลบเมื่อปิดแท็บ', 2),
  ('dev-7-3-3', 'dev-7-3', 'Cookie คืออะไร และต่างจาก Local Storage อย่างไร?', 'Cookie เป็นข้อมูลขนาดเล็กที่ Browser สามารถแนบไปกับ HTTP Request อัตโนมัติตามเงื่อนไข Domain, Path และ SameSite ส่วน Local Storage ไม่ถูกส่งไปกับ Request อัตโนมัติ', 3),
  ('dev-7-3-4', 'dev-7-3', 'ถ้าเราเก็บ JWT ไว้ใน Local Storage มีความเสี่ยงอะไร?', 'หากเว็บไซต์มีช่องโหว่ XSS ผู้โจมตีอาจใช้ JavaScript อ่านและขโมย Token ได้ จึงต้องระมัดระวังเรื่องการจัดเก็บ Token', 4),
  ('dev-7-3-5', 'dev-7-3', 'HttpOnly Cookie คืออะไร และมีข้อดีอย่างไร?', 'เป็น Cookie ที่ JavaScript ฝั่ง Browser ไม่สามารถอ่านผ่าน document.cookie ได้ ช่วยลดความเสี่ยงการขโมย Cookie ผ่าน XSS แต่ยังต้องป้องกัน CSRF และ XSS ในรูปแบบอื่นด้วย', 5),
  ('dev-7-4-1', 'dev-7-4', 'JWT คืออะไร และทำไมระบบ Login ถึงนิยมใช้?', 'JSON Web Token เป็นรูปแบบ Token ที่มี Claims และสามารถตรวจสอบความถูกต้องด้วย Signature ได้ มักใช้ส่งข้อมูลยืนยันตัวตนระหว่าง Client และ Server', 1),
  ('dev-7-4-2', 'dev-7-4', 'JWT มีทั้งหมดกี่ส่วน และมีอะไรบ้าง?', 'JWT แบบ Signed ทั่วไปมี 3 ส่วน คือ Header, Payload และ Signature', 2),
  ('dev-7-4-3', 'dev-7-4', 'หลังจาก Login สำเร็จ Frontend จะนำ JWT ไปเรียก API อย่างไร?', 'โดยทั่วไปแนบ Token ใน Authorization Header รูปแบบ Bearer <token> หรือใช้ Cookie ตามการออกแบบระบบ', 3),
  ('dev-7-4-4', 'dev-7-4', 'Access Token กับ Refresh Token ต่างกันอย่างไร?', 'Access Token ใช้เข้าถึง API โดยทั่วไปมีอายุสั้น ส่วน Refresh Token ใช้ขอ Access Token ใหม่ โดยควรเก็บและควบคุมอย่างปลอดภัย', 4),
  ('dev-7-4-5', 'dev-7-4', 'ถ้า JWT หมดอายุ ขณะ User กำลังใช้งานระบบ จะเกิดอะไรขึ้น?', 'Backend จะปฏิเสธ Token ที่หมดอายุ เช่น ตอบ 401 และ Frontend อาจใช้ Refresh Token ขอ Token ใหม่ หรือให้ Login อีกครั้ง', 5),
  ('dev-7-4-6', 'dev-7-4', 'Authentication กับ Authorization ต่างกันอย่างไร?', 'Authentication คือการตรวจสอบว่าผู้ใช้เป็นใคร ส่วน Authorization คือการตรวจสอบว่าผู้ใช้นั้นมีสิทธิ์ทำอะไร เช่น User ธรรมดาไม่สามารถเข้าถึง API ของ Admin', 6),
  ('dev-7-5-1', 'dev-7-5', 'Node.js คืออะไร และแตกต่างจาก JavaScript ที่รันใน Browser อย่างไร?', 'Node.js เป็น JavaScript Runtime ที่ทำงานนอก Browser เช่น ฝั่ง Server สามารถเข้าถึงไฟล์และระบบเครือข่ายผ่าน API ของ Node.js ได้ ส่วน Browser มี Web APIs เช่น DOM และ Local Storage', 1),
  ('dev-7-5-2', 'dev-7-5', 'Middleware ใน Express.js คืออะไร ใช้ทำอะไรได้บ้าง?', 'เป็น Function ที่ทำงานระหว่าง Request และ Response เช่น ตรวจสอบ JWT, Logging, ตรวจสอบข้อมูล หรือจัดการ Error โดยสามารถเรียก next() เพื่อส่งต่อการทำงาน', 2),
  ('dev-7-5-3', 'dev-7-5', 'GET, POST, PUT, PATCH และ DELETE แตกต่างกันอย่างไร?', 'GET ใช้ดึงข้อมูล, POST ใช้ส่งข้อมูลหรือสร้าง Resource, PUT ใช้แทนที่ Resource, PATCH ใช้แก้ไขบางส่วน และ DELETE ใช้ลบ Resource', 3),
  ('dev-7-5-4', 'dev-7-5', 'async/await ใน Node.js ใช้ทำอะไร และต้องจัดการ Error อย่างไร?', 'ใช้จัดการการทำงานแบบ Asynchronous ให้เขียนและอ่านง่ายขึ้น โดยจับ Error ผ่าน try/catch หรือส่ง Error ให้ Error Middleware ของ Framework', 4),
  ('dev-7-5-5', 'dev-7-5', 'Environment Variable เช่น JWT_SECRET หรือ DATABASE_URL มีไว้ทำอะไร?', 'ใช้จัดเก็บ Configuration ที่ต่างกันตาม Environment และข้อมูลลับ โดยไม่ Hardcode ลง Source Code ต้องไม่ Commit Secret ขึ้น Git หรือเปิดเผยให้ Frontend', 5),
  ('dev-7-6-1', 'dev-7-6', 'User Login สำเร็จแล้ว แต่เรียก API /profile ได้ 401 Unauthorized จะตรวจสอบอะไรบ้าง?', 'ตรวจสอบว่ามี Token หรือไม่, Header ถูกต้องหรือไม่, Token หมดอายุหรือยัง, Signature ถูกต้องหรือไม่ และ Backend ตั้งค่า Authentication Middleware ถูกต้องหรือไม่', 1),
  ('dev-7-6-2', 'dev-7-6', 'ถ้า User แก้ข้อมูล Role ใน Local Storage จาก user เป็น admin จะป้องกันอย่างไร?', 'ห้ามเชื่อ Role จาก Local Storage โดยตรง Backend ต้องตรวจสอบสิทธิ์จากข้อมูลที่เชื่อถือได้ เช่น Database หรือ Claims ใน JWT ที่ผ่านการตรวจสอบ Signature และความถูกต้องแล้ว', 2),
  ('dev-7-6-3', 'dev-7-6', 'ถ้า User กด Logout แล้ว JWT เดิมยังไม่หมดอายุ ยังสามารถใช้เรียก API ได้ไหม?', 'ถ้าเป็น Stateless JWT ที่ยังไม่หมดอายุและไม่มีระบบ Revocation ก็อาจยังใช้ได้ การ Logout ฝั่ง Client อย่างเดียวไม่ทำให้ JWT ถูกยกเลิกทันที', 3),
  ('dev-7-6-4', 'dev-7-6', 'ถ้ามี API /admin/users แต่ User ธรรมดานำ JWT ของตัวเองมาเรียก API นี้ Backend ควรทำอย่างไร?', 'Backend ต้องตรวจสอบ Authentication ก่อน จากนั้นตรวจสอบ Role/Permission หาก Token ถูกต้องแต่ไม่มีสิทธิ์ ควรตอบ 403 Forbidden', 4)
ON CONFLICT (id) DO NOTHING;

COMMIT;
