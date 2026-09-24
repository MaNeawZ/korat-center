import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import { questionSetSchema, type InterviewQuestionSet } from "@/lib/interview-question-sets";

export async function getInterviewQuestionSets(): Promise<{ available: boolean; sets: InterviewQuestionSet[] }> {
  try {
    const { data, error } = await getSupabaseAdmin().from("app_interview_question_sets")
      .select("id,role,questions").eq("is_current", true).order("role");
    if (error || data?.length !== 3) return { available: false, sets: [] };
    const parsed = data.map((row) => questionSetSchema.safeParse(row));
    if (parsed.some((row) => !row.success)) return { available: false, sets: [] };
    const sets = parsed.map((row) => row.data!);
    if (new Set(sets.map((set) => set.role)).size !== 3) return { available: false, sets: [] };
    return { available: true, sets };
  } catch { return { available: false, sets: [] }; }
}

export async function getInterviewQuestionSet(id: string): Promise<InterviewQuestionSet | null> {
  const { data, error } = await getSupabaseAdmin().from("app_interview_question_sets")
    .select("id,role,questions").eq("id", id).maybeSingle();
  if (error) throw new Error("โหลดชุดคำถามไม่สำเร็จ กรุณาลองใหม่");
  if (!data) return null;
  const parsed = questionSetSchema.safeParse(data);
  if (!parsed.success) throw new Error("รูปแบบชุดคำถามไม่ถูกต้อง กรุณาติดต่อผู้ดูแล");
  return parsed.data;
}
