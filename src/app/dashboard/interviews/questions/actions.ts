"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { hasPageAccess } from "@/lib/page-access";
import { getSupabaseAdmin } from "@/lib/supabase";
import { saveQuestionSetSchema, type QuestionSetSaveResult } from "@/lib/interview-question-sets";

export async function saveInterviewQuestionSet(input: unknown): Promise<QuestionSetSaveResult> {
  const actor = await requireUser();
  if (!(await hasPageAccess(actor, "interviews"))) return { success: false, message: "คุณไม่มีสิทธิ์จัดการคำถามสัมภาษณ์" };
  const parsed = saveQuestionSetSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const index = issue?.path[0] === "questions" && typeof issue.path[1] === "number" ? issue.path[1] + 1 : null;
    return { success: false, message: `${index ? `คำถามข้อ ${index}: ` : ""}${issue?.message ?? "กรุณาตรวจข้อมูลคำถามและคะแนน"}` };
  }
  const { role, revision, questions } = parsed.data;
  try {
    const { data, error } = await getSupabaseAdmin().rpc("save_interview_question_set", {
      p_role: role, p_expected_id: revision, p_questions: questions, p_actor: actor.id,
    });
    if (error) return { success: false, message: "บันทึกคำถามไม่สำเร็จ กรุณาตรวจการเชื่อมต่อหรือติดตั้ง migration 029 แล้วลองใหม่ ข้อมูลในหน้ายังอยู่" };
    if (!data) return { success: false, message: "ชุดคำถามนี้ถูกแก้ไขจากหน้าต่างอื่นแล้ว กรุณาคัดลอกสิ่งที่แก้ไว้แล้วโหลดหน้าใหม่" };
    revalidatePath("/dashboard/interviews/questions");
    revalidatePath("/dashboard/interviews/new");
    return { success: true, set: { id: data as string, role, questions } };
  } catch { return { success: false, message: "เชื่อมต่อไม่สำเร็จ ข้อมูลในหน้ายังอยู่ กรุณาลองบันทึกอีกครั้ง" }; }
}
