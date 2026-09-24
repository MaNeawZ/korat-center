import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getInterviewQuestionSets } from "@/lib/interview-question-set-data";
import { QuestionSetEditor } from "./question-set-editor";
import styles from "../interviews.module.css";

export default async function InterviewQuestionsPage() {
  const actor = await requireUser();
  await requirePageAccess(actor, "interviews");
  const bank = await getInterviewQuestionSets();
  return <main className={`shell ${styles.page}`}>
    <Link href="/dashboard/interviews" className={styles.back}>← กลับไปการสัมภาษณ์</Link>
    <header className={styles.formHeader}><div><p className="eyebrow">QUESTION BANK · ROLE-SPECIFIC SCORECARDS</p><h1>จัดการคำถามและคะแนน</h1><p>ออกแบบบทสนทนาให้ตรงสายงาน แก้ไขแต่ละชุดได้อย่างอิสระ</p></div></header>
    {bank.available ? <QuestionSetEditor initialSets={bank.sets} /> : <div className={styles.notice} role="alert">ยังโหลดชุดคำถามไม่ได้ กรุณาตรวจการเชื่อมต่อฐานข้อมูล หากเป็นการติดตั้งครั้งแรก ให้รัน <code>029_interview_question_sets.sql</code> หลัง migration 028</div>}
  </main>;
}
