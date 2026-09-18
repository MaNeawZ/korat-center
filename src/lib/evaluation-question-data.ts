import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getDefaultEvaluationQuestions } from "@/lib/evaluation-questions";
import type { EvaluationBankQuestion, EvaluationQuestionBank } from "@/lib/evaluation-question-bank";

export async function getEvaluationQuestionBank(): Promise<EvaluationQuestionBank> {
  try {
    const { data, error } = await getSupabaseAdmin()
      .from("app_evaluation_questions")
      .select("id,group_id,text,guidance,sort_order,revision")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true });
    if (error?.code === "42P01" || error?.code === "PGRST205") {
      return {
        questions: getDefaultEvaluationQuestions(), available: false,
        message: "ขณะนี้ใช้ชุดคำถามเริ่มต้น การจัดการคำถามยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
      };
    }
    if (error) throw error;
    return { questions: data as EvaluationBankQuestion[], available: true };
  } catch {
    return {
      questions: [], available: false,
      message: "โหลดชุดคำถามไม่สำเร็จ กรุณาลองโหลดหน้าใหม่อีกครั้ง",
    };
  }
}
