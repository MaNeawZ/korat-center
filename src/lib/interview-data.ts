import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { InterviewListItem, InterviewRecord } from "@/lib/interviews";

export async function getInterviews(page: number, search: string, role: string, decision: string) {
  let query = getSupabaseAdmin().from("app_junior_interviews")
    .select("id,candidate_name,candidate_code,role,interview_date,interviewer,decision,score", { count: "exact" });
  if (search) query = query.ilike("candidate_name", `%${search.replace(/[\\%_]/g, "\\$&")}%`);
  if (role) query = query.eq("role", role);
  if (decision) query = query.eq("decision", decision);
  const { data, error, count } = await query.order("interview_date", { ascending: false }).order("created_at", { ascending: false }).range((page - 1) * 20, page * 20 - 1);
  if (error) return { items: [] as InterviewListItem[], count: 0, available: false };
  return { items: data as InterviewListItem[], count: count ?? 0, available: true };
}

export async function getInterview(id: string): Promise<InterviewRecord | null> {
  const { data, error } = await getSupabaseAdmin().from("app_junior_interviews")
    .select("id,revision,document,question_snapshot,created_by,created_at,updated_at").eq("id", id).maybeSingle();
  if (error) throw new Error("ไม่สามารถโหลดผลสัมภาษณ์ได้ กรุณาลองใหม่");
  return data as InterviewRecord | null;
}
