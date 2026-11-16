import type { EvaluationBankQuestion, EvaluationQuestionGroupId } from "./evaluation-question-bank";

export type EvaluationRound = 7 | 15 | 30 | 90;

type EvaluationQuestion = {
  text: string;
  guidance?: string;
};

type EvaluationQuestionGroup = {
  title: string;
  description?: string;
  questions: readonly EvaluationQuestion[];
};

export const devEvaluationQuestions: Record<EvaluationRound, readonly EvaluationQuestionGroup[]> = {
  7: [
    {
      title: "เทคนิคอล — Node.js",
      questions: [
        { text: "ยกตัวอย่างเรื่องที่ได้เรียนรู้มาเพิ่มของ Node หน่อยที่คิดว่าน่าสนใจ" },
        { text: "หลังจากเทรน Node.js มา 7 วัน ลองอธิบายว่า Node.js คืออะไร และเหมาะกับงานแบบไหน" },
        { text: "package.json มีไว้ทำอะไร และส่วนไหนที่เราใช้งานบ่อย" },
        { text: "dependencies กับ devDependencies ต่างกันอย่างไร" },
        { text: "async/await ใช้แก้ปัญหาอะไร" },
        { text: "Promise คืออะไร และสถานะของ Promise มีอะไรบ้าง" },
        { text: "GET / POST / PUT / PATCH / DELETE ต่างกันอย่างไร" },
        { text: "HTTP Status เช่น 200, 201, 400, 401, 404, 500 หมายถึงอะไร" },
        { text: "Middleware คืออะไร ยกตัวอย่างการใช้งาน" },
        { text: "ถ้า API Error เราควรจัดการ Error อย่างไร ไม่ให้ Server ล่ม" },
        { text: "Environment Variable เช่น .env ใช้ทำอะไร" },
        { text: "ทำไมเราไม่ควรเขียน Password หรือ Database Connection ลงใน Source Code ตรง ๆ" },
        { text: "ถ้า API ช้า น้องจะเริ่มหาสาเหตุจากตรงไหน" },
      ],
    },
    {
      title: "สภาพแวดล้อม",
      questions: [
        { text: "7 วันที่ผ่านมา การทำงานเป็นอย่างไรบ้าง" },
        { text: "มีส่วนไหนที่รู้สึกว่ายากหรือยังไม่เข้าใจไหม" },
        { text: "การเทรนเร็วหรือช้าเกินไปไหม" },
        { text: "มีเรื่องอะไรที่อยากให้พี่ช่วยเพิ่มเติมไหม" },
        { text: "กล้าถามเวลาติดปัญหาหรือยังมีอะไรทำให้ไม่กล้าถาม" },
        { text: "ใน 7 วันที่ผ่านมา เรื่องไหนรู้สึกว่าตัวเองทำได้ดี" },
        { text: "มีอะไรที่คิดว่าตัวเองต้องปรับปรุงทันทีไหม" },
      ],
    },
    {
      title: "Local Storage & Cookie",
      description: "วัดความเข้าใจการจัดเก็บข้อมูลฝั่ง Client",
      questions: [
        { text: "Local Storage คืออะไร ใช้เก็บข้อมูลอะไรได้บ้าง?", guidance: "เป็นพื้นที่เก็บข้อมูลฝั่ง Browser แบบ Key-Value ข้อมูลไม่หายเมื่อ Refresh หรือปิด Browser ตามปกติ แต่ JavaScript บนหน้าเว็บสามารถเข้าถึงได้" },
        { text: "Local Storage กับ Session Storage ต่างกันอย่างไร?", guidance: "Local Storage เก็บข้อมูลข้ามการปิดและเปิด Browser ได้ ส่วน Session Storage จะผูกกับ Page Session ของแท็บนั้น และโดยทั่วไปจะถูกลบเมื่อปิดแท็บ" },
        { text: "Cookie คืออะไร และต่างจาก Local Storage อย่างไร?", guidance: "Cookie เป็นข้อมูลขนาดเล็กที่ Browser สามารถแนบไปกับ HTTP Request อัตโนมัติตามเงื่อนไข Domain, Path และ SameSite ส่วน Local Storage ไม่ถูกส่งไปกับ Request อัตโนมัติ" },
        { text: "ถ้าเราเก็บ JWT ไว้ใน Local Storage มีความเสี่ยงอะไร?", guidance: "หากเว็บไซต์มีช่องโหว่ XSS ผู้โจมตีอาจใช้ JavaScript อ่านและขโมย Token ได้ จึงต้องระมัดระวังเรื่องการจัดเก็บ Token" },
        { text: "HttpOnly Cookie คืออะไร และมีข้อดีอย่างไร?", guidance: "เป็น Cookie ที่ JavaScript ฝั่ง Browser ไม่สามารถอ่านผ่าน document.cookie ได้ ช่วยลดความเสี่ยงการขโมย Cookie ผ่าน XSS แต่ยังต้องป้องกัน CSRF และ XSS ในรูปแบบอื่นด้วย" },
      ],
    },
    {
      title: "JWT & Authentication",
      description: "วัดความเข้าใจ Login, Token และการจัดการสิทธิ์",
      questions: [
        { text: "JWT คืออะไร และทำไมระบบ Login ถึงนิยมใช้?", guidance: "JSON Web Token เป็นรูปแบบ Token ที่มี Claims และสามารถตรวจสอบความถูกต้องด้วย Signature ได้ มักใช้ส่งข้อมูลยืนยันตัวตนระหว่าง Client และ Server" },
        { text: "JWT มีทั้งหมดกี่ส่วน และมีอะไรบ้าง?", guidance: "JWT แบบ Signed ทั่วไปมี 3 ส่วน คือ Header, Payload และ Signature" },
        { text: "หลังจาก Login สำเร็จ Frontend จะนำ JWT ไปเรียก API อย่างไร?", guidance: "โดยทั่วไปแนบ Token ใน Authorization Header รูปแบบ Bearer <token> หรือใช้ Cookie ตามการออกแบบระบบ" },
        { text: "Access Token กับ Refresh Token ต่างกันอย่างไร?", guidance: "Access Token ใช้เข้าถึง API โดยทั่วไปมีอายุสั้น ส่วน Refresh Token ใช้ขอ Access Token ใหม่ โดยควรเก็บและควบคุมอย่างปลอดภัย" },
        { text: "ถ้า JWT หมดอายุ ขณะ User กำลังใช้งานระบบ จะเกิดอะไรขึ้น?", guidance: "Backend จะปฏิเสธ Token ที่หมดอายุ เช่น ตอบ 401 และ Frontend อาจใช้ Refresh Token ขอ Token ใหม่ หรือให้ Login อีกครั้ง" },
        { text: "Authentication กับ Authorization ต่างกันอย่างไร?", guidance: "Authentication คือการตรวจสอบว่าผู้ใช้เป็นใคร ส่วน Authorization คือการตรวจสอบว่าผู้ใช้นั้นมีสิทธิ์ทำอะไร เช่น User ธรรมดาไม่สามารถเข้าถึง API ของ Admin" },
      ],
    },
    {
      title: "Node.js & Express.js",
      description: "วัดความเข้าใจการพัฒนา Backend API",
      questions: [
        { text: "Node.js คืออะไร และแตกต่างจาก JavaScript ที่รันใน Browser อย่างไร?", guidance: "Node.js เป็น JavaScript Runtime ที่ทำงานนอก Browser เช่น ฝั่ง Server สามารถเข้าถึงไฟล์และระบบเครือข่ายผ่าน API ของ Node.js ได้ ส่วน Browser มี Web APIs เช่น DOM และ Local Storage" },
        { text: "Middleware ใน Express.js คืออะไร ใช้ทำอะไรได้บ้าง?", guidance: "เป็น Function ที่ทำงานระหว่าง Request และ Response เช่น ตรวจสอบ JWT, Logging, ตรวจสอบข้อมูล หรือจัดการ Error โดยสามารถเรียก next() เพื่อส่งต่อการทำงาน" },
        { text: "GET, POST, PUT, PATCH และ DELETE แตกต่างกันอย่างไร?", guidance: "GET ใช้ดึงข้อมูล, POST ใช้ส่งข้อมูลหรือสร้าง Resource, PUT ใช้แทนที่ Resource, PATCH ใช้แก้ไขบางส่วน และ DELETE ใช้ลบ Resource" },
        { text: "async/await ใน Node.js ใช้ทำอะไร และต้องจัดการ Error อย่างไร?", guidance: "ใช้จัดการการทำงานแบบ Asynchronous ให้เขียนและอ่านง่ายขึ้น โดยจับ Error ผ่าน try/catch หรือส่ง Error ให้ Error Middleware ของ Framework" },
        { text: "Environment Variable เช่น JWT_SECRET หรือ DATABASE_URL มีไว้ทำอะไร?", guidance: "ใช้จัดเก็บ Configuration ที่ต่างกันตาม Environment และข้อมูลลับ โดยไม่ Hardcode ลง Source Code ต้องไม่ Commit Secret ขึ้น Git หรือเปิดเผยให้ Frontend" },
      ],
    },
    {
      title: "สถานการณ์จริง (Scenario)",
      description: "วัดการคิดวิเคราะห์และแก้ปัญหา",
      questions: [
        { text: "User Login สำเร็จแล้ว แต่เรียก API /profile ได้ 401 Unauthorized จะตรวจสอบอะไรบ้าง?", guidance: "ตรวจสอบว่ามี Token หรือไม่, Header ถูกต้องหรือไม่, Token หมดอายุหรือยัง, Signature ถูกต้องหรือไม่ และ Backend ตั้งค่า Authentication Middleware ถูกต้องหรือไม่" },
        { text: "ถ้า User แก้ข้อมูล Role ใน Local Storage จาก user เป็น admin จะป้องกันอย่างไร?", guidance: "ห้ามเชื่อ Role จาก Local Storage โดยตรง Backend ต้องตรวจสอบสิทธิ์จากข้อมูลที่เชื่อถือได้ เช่น Database หรือ Claims ใน JWT ที่ผ่านการตรวจสอบ Signature และความถูกต้องแล้ว" },
        { text: "ถ้า User กด Logout แล้ว JWT เดิมยังไม่หมดอายุ ยังสามารถใช้เรียก API ได้ไหม?", guidance: "ถ้าเป็น Stateless JWT ที่ยังไม่หมดอายุและไม่มีระบบ Revocation ก็อาจยังใช้ได้ การ Logout ฝั่ง Client อย่างเดียวไม่ทำให้ JWT ถูกยกเลิกทันที" },
        { text: "ถ้ามี API /admin/users แต่ User ธรรมดานำ JWT ของตัวเองมาเรียก API นี้ Backend ควรทำอย่างไร?", guidance: "Backend ต้องตรวจสอบ Authentication ก่อน จากนั้นตรวจสอบ Role/Permission หาก Token ถูกต้องแต่ไม่มีสิทธิ์ ควรตอบ 403 Forbidden" },
      ],
    },
  ],
  15: [
    {
      title: "เทคนิคอล — Vue.js",
      questions: [
        { text: "ยกตัวอย่างเรื่องที่ได้เรียนรู้มาเพิ่มของ Vue หน่อยที่คิดว่าน่าสนใจ" },
        { text: "Vue.js คืออะไร และทำไมถึงใช้ Vue" },
        { text: "Component คืออะไร ทำไมเราต้องแบ่ง Component" },
        { text: "props ใช้ทำอะไร" },
        { text: "emit ใช้ทำอะไร" },
        { text: "data, computed, methods ต่างกันอย่างไร" },
        { text: "computed กับ watch ต่างกันอย่างไร" },
        { text: "Lifecycle ของ Vue มีอะไรบ้าง" },
        { text: "mounted() ใช้ในกรณีไหน" },
        { text: "v-model ทำงานอย่างไร" },
        { text: "ถ้าจะเรียก API ตอนเปิดหน้า จะทำตรงไหน" },
        { text: "ถ้า API โหลดช้า ควรออกแบบ UI อย่างไร" },
        { text: "ถ้า API Error หน้าเว็บควรแสดงอะไรกับ User" },
        { text: "Vue Router ใช้ทำอะไร" },
        { text: "Parameter กับ Query String ต่างกันอย่างไร" },
        { text: "ทำไมไม่ควรเขียนทุกอย่างไว้ Component เดียว" },
        { text: "ถ้าหน้าเว็บ Render ช้า จะเริ่มตรวจสอบอะไร" },
        { text: "ถ้าข้อมูลเปลี่ยนแต่หน้าเว็บไม่เปลี่ยน จะ Debug อย่างไร" },
        { text: "User กด Submit รัว ๆ 5 ครั้ง แล้วเกิด API Request 5 ครั้ง น้องจะแก้ปัญหานี้อย่างไร" },
      ],
    },
    {
      title: "สภาพแวดล้อม",
      questions: [
        { text: "มี Process ไหนที่ยังไม่เข้าใจ" },
        { text: "Feedback จากพี่ที่เทรนส่วนไหนที่คิดว่าตัวเองต้องปรับปรุง" },
        { text: "มีช่วงไหนที่ติดปัญหานานแต่ไม่ได้แจ้งทีมไหม เพราะอะไร" },
        { text: "งานที่ได้รับตอนนี้ยากหรือง่ายเกินไปไหม" },
      ],
    },
  ],
  30: [
    {
      title: "เทคนิคอล — Go",
      questions: [
        { text: "ยกตัวอย่างเรื่องที่ได้เรียนรู้มาเพิ่มของ Go หน่อยที่คิดว่าน่าสนใจ" },
        { text: "Golang แตกต่างจาก Node.js ในมุมของน้องอย่างไร" },
        { text: "ทำไมบางระบบถึงเลือกใช้ Go" },
        { text: "struct คืออะไร" },
        { text: "interface คืออะไร" },
        { text: "Pointer คืออะไร และใช้ทำอะไร" },
        { text: "Goroutine คืออะไร" },
        { text: "Channel คืออะไร" },
        { text: "defer ใช้ทำอะไร" },
        { text: "Go จัดการ Error แตกต่างจากภาษาอื่นอย่างไร" },
        { text: "context.Context ใช้ทำอะไร" },
        { text: "ถ้าจะออกแบบ REST API ด้วย Go จะจัด Folder อย่างไร" },
        { text: "Controller / Service / Repository มีหน้าที่ต่างกันอย่างไร" },
        { text: "Connection Pool คืออะไร" },
        { text: "Transaction ใช้เมื่อไร" },
        {
          text: "ถ้าให้สร้าง Login API 1 ตัว น้องคิดว่าต้องมีส่วนประกอบอะไรบ้าง",
          guidance: "ควรพูดได้ประมาณ: Request → Validation → Database → Password Hash → JWT → Response → Error Handling",
        },
        {
          text: "ถ้า User กด Login ผิด 1,000 ครั้ง เราควรป้องกันอย่างไร",
          guidance: "ถามต่อจาก Login API เพื่อดูความคิดด้าน Security เช่น Rate Limit / Account Lock / Monitoring",
        },
      ],
    },
    {
      title: "สภาพแวดล้อม",
      questions: [
        { text: "เดือนแรกคิดว่าตัวเองพัฒนาขึ้นเรื่องอะไรที่สุด" },
        { text: "เรื่องอะไรที่ยังเป็นจุดอ่อนของตัวเอง" },
        { text: "ตอนนี้ถ้าพี่ให้งานใหม่โดยบอกแค่ Requirement น้องคิดว่าสามารถเริ่มเองได้ไหม" },
        { text: "เวลาติดปัญหา ปัจจุบันใช้เวลาประมาณเท่าไรก่อนขอความช่วยเหลือ" },
        { text: "ถ้าให้ประเมินตัวเองเรื่อง Technical / Communication / Responsibility จุดไหนดีที่สุดและจุดไหนต้องพัฒนา" },
        { text: "สมมติพี่ให้ Task วันจันทร์ Deadline วันศุกร์ วันพุธน้องรู้แล้วว่าไม่ทัน น้องจะทำอย่างไร" },
      ],
    },
  ],
  90: [
    {
      title: "Technical Growth",
      questions: [
        { text: "ตั้งแต่วันแรกถึงวันนี้ Technical ตัวเองพัฒนาขึ้นอย่างไร" },
        { text: "ระหว่าง Node / Vue / Golang ตัวเองถนัดอะไรที่สุด เพราะอะไร" },
        { text: "อะไรที่ยังไม่มั่นใจ" },
        { text: "Project ที่ทำมา 3 เดือน งานไหนยากที่สุด" },
        { text: "ปัญหาที่ยากที่สุดที่เคยแก้คืออะไร" },
        { text: "ตอนนั้นวิเคราะห์ปัญหาอย่างไร" },
        { text: "Code ของตัวเองเมื่อเดือนแรกกับปัจจุบันต่างกันอย่างไร" },
        { text: "Technical เรื่องอะไรที่อยากพัฒนาต่อ" },
      ],
    },
    {
      title: "Problem Solving",
      questions: [
        { text: "User แจ้งว่า “ระบบใช้ไม่ได้” แต่ไม่มีข้อมูลเพิ่มเติม น้องจะเริ่ม Debug อย่างไร" },
        { text: "QA แจ้ง Bug แต่ Dev เครื่องตัวเองทำไม่เกิด จะทำอย่างไร" },
        { text: "ระบบเกิด Bug Production แต่ไม่มี Senior อยู่ น้องจะทำอะไรเป็นอันดับแรก" },
        { text: "เวลารับ Task คิดว่าหน้าที่ของเราจบตรงไหน" },
        { text: "Developer มีหน้าที่แค่เขียน Code หรือไม่ เพราะอะไร" },
        { text: "ถ้างานใกล้ Deadline แล้วพบว่ามี Risk ควรทำอย่างไร" },
        { text: "ถ้าทำผิดจะกล้าบอกทีมไหม" },
        { text: "ถ้าพบ Bug ที่ไม่ได้เกี่ยวกับ Task ตัวเอง จะทำอย่างไร" },
        { text: "ถ้าเห็น Process ในทีมที่คิดว่าน่าจะปรับปรุง จะทำอย่างไร" },
        { text: "ใน 3 เดือนที่ผ่านมา เคยมีเรื่องไหนที่ตัวเอง Take Ownership โดยไม่ต้องให้พี่สั่งไหม" },
        { text: "ถ้าพี่หยุดงานหนึ่งสัปดาห์ น้องคิดว่างานของตัวเองยังเดินต่อได้ไหม และต้องเตรียมอะไรบ้าง" },
        { text: "เคยมีความคิดเห็นไม่ตรงกับเพื่อนหรือ Senior ไหม จัดการอย่างไร" },
        { text: "เวลาติดปัญหาแจ้งทีมอย่างไร" },
        { text: "คิดว่าตัวเอง Communication ดีหรือยัง" },
        { text: "เคยช่วยเพื่อนแก้ปัญหาเรื่องอะไรบ้าง" },
        { text: "ถ้าเพื่อนขอความช่วยเหลือขณะที่เรางานเยอะ จะจัดการอย่างไร" },
        { text: "ถ้ามี Junior เข้ามาใหม่ คิดว่าสามารถสอนอะไรเขาได้บ้าง" },
        { text: "เล่าเหตุการณ์ที่ทำงานผิดพลาด แล้วน้องจัดการกับความผิดพลาดนั้นอย่างไร" },
        { text: "เคยมีงานที่ไม่ชอบทำไหม แล้วจัดการกับตัวเองอย่างไร" },
        { text: "ถ้าวันหนึ่งได้รับ Task ที่คิดว่าเกินความสามารถตัวเอง จะทำอย่างไร" },
        { text: "ถ้ามีเพื่อนที่ Technical เก่งกว่าเราเยอะ น้องรู้สึกอย่างไร" },
      ],
    },
  ],
};

export const recurringDevEvaluationQuestions: EvaluationQuestionGroup = {
  title: "คำถามที่ควรถามทุกรอบ",
  description: "ใช้คำถามชุดเดิมเพื่อเปรียบเทียบพัฒนาการระหว่าง 7 → 15 → 30 → 90 วัน",
  questions: [
    { text: "ตอนนี้เรื่องอะไรที่คิดว่าตัวเองทำได้ดีที่สุด" },
    { text: "เรื่องอะไรที่คิดว่าตัวเองต้องพัฒนามากที่สุด" },
    { text: "มีอะไรที่ติดปัญหาแต่ยังไม่ได้รับความช่วยเหลือไหม" },
    { text: "มีอะไรที่อยากให้พี่หรือทีมช่วยเพื่อให้ทำงานได้ดีขึ้น" },
    { text: "ถ้าให้คะแนนตัวเองจาก 10 คะแนนในเรื่อง Technical / Communication / Responsibility จะให้เท่าไร และเพราะอะไร" },
    { text: "ถนัด frontend หรือ backend" },
    { text: "ออกจากหอกี่โมง" },
    { text: "ถึงออฟฟิศกี่โมง" },
    { text: "รู้จักใครเพิ่มบ้าง" },
    { text: "สนิทกับใครที่สุด" },
    { text: "ถามงานใคร" },
    { text: "พักเที่ยงกินข้าวไหน" },
  ],
};

// Used to seed the shared bank and keep evaluations usable before its migration.
export function getDefaultEvaluationQuestions(): EvaluationBankQuestion[] {
  const groups = Object.entries(devEvaluationQuestions).flatMap(([round, items]) =>
    items.map((group, index) => ({
      id: `dev-${round}-${index + 1}` as EvaluationQuestionGroupId,
      questions: group.questions,
    })),
  );
  groups.push({ id: "dev-common", questions: recurringDevEvaluationQuestions.questions });
  return groups.flatMap((group) => group.questions.map((question, index) => ({
    id: `${group.id}-${index + 1}`,
    group_id: group.id,
    text: question.text,
    guidance: question.guidance ?? "",
    sort_order: index + 1,
    revision: "",
  })));
}
