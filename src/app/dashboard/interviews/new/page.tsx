import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { newInterview } from "@/lib/interviews";
import { InterviewForm } from "../interview-form";
import Link from "next/link";
import { getInterviewQuestionSets } from "@/lib/interview-question-set-data";

export default async function NewInterviewPage() {
  const actor = await requireUser();
  await requirePageAccess(actor, "interviews");
  const bank = await getInterviewQuestionSets();
  if (!bank.available) return <main className="shell"><h1>เริ่มสัมภาษณ์ใหม่</h1><p role="alert">ยังโหลดชุดคำถามไม่ได้ กรุณาตรวจการเชื่อมต่อ และรัน migration 029_interview_question_sets.sql หากยังไม่ได้ติดตั้ง</p><Link href="/dashboard/interviews">กลับไปประวัติการสัมภาษณ์</Link></main>;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const id = randomUUID();
  const set = bank.sets.find((set) => set.role === "frontend")!;
  return <InterviewForm key={id} id={id} initial={newInterview(actor.name, today, set)} initialRevision={null} questionSets={bank.sets} initialQuestions={set.questions} />;
}
