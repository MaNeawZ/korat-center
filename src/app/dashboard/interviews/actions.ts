"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { hasPageAccess } from "@/lib/page-access";
import { getSupabaseAdmin } from "@/lib/supabase";
import { interviewSchema, summarizeInterview, type InterviewSaveResult } from "@/lib/interviews";
import { latestInterviewVersion, questionsForRole } from "@/lib/interview-questions";

const identitySchema = z.object({ id: z.uuid(), revision: z.uuid().nullable() });
const path = "/dashboard/interviews";

export async function saveInterview(identity: unknown, input: unknown): Promise<InterviewSaveResult> {
  const actor = await requireUser();
  if (!(await hasPageAccess(actor, "interviews"))) return { success: false, message: "คุณไม่มีสิทธิ์บันทึกการสัมภาษณ์" };
  const key = identitySchema.safeParse(identity);
  const parsed = interviewSchema.safeParse(input);
  if (!key.success) return { success: false, message: "รหัสรายการไม่ถูกต้อง กรุณาเปิดรายการใหม่" };
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? "กรุณาตรวจสอบข้อมูล" };
  const value = parsed.data;
  const summary = summarizeInterview(value.role, value.answers, value.version);
  const revision = randomUUID();
  const payload = {
    candidate_name: value.candidateName, candidate_code: value.candidateCode,
    role: value.role, interview_date: value.interviewDate, interviewer: value.interviewer,
    decision: value.decision, score: summary.ready ? Number(summary.total.toFixed(2)) : null,
    document: value, question_snapshot: questionsForRole(value.role, value.version),
    updated_by: actor.id, updated_at: new Date().toISOString(), revision,
  };
  try {
    const db = getSupabaseAdmin();
    if (key.data.revision) {
      const { data: current, error } = await db.from("app_junior_interviews")
        .select("document").eq("id", key.data.id).eq("revision", key.data.revision).maybeSingle();
      if (error) return { success: false, message: "ตรวจสอบบันทึกเดิมไม่สำเร็จ กรุณาลองบันทึกอีกครั้ง" };
      if (!current) return { success: false, message: "รายการถูกแก้ไขจากหน้าต่างอื่นหรือถูกลบแล้ว กรุณาคัดลอกบันทึกไว้แล้วเปิดรายการใหม่" };
      const previous = current.document;
      const upgradeDraft = previous.decision === "pending" && value.decision === "pending"
        && previous.version < value.version && value.version === latestInterviewVersion;
      if (previous.version !== value.version && !upgradeDraft) {
        return { success: false, message: "เปลี่ยนชุดคำถามได้เฉพาะฉบับร่างไปเป็นรุ่นล่าสุด กรุณาบันทึกฉบับร่างก่อนเพิ่มคำถามใหม่" };
      }
    }
    const result = key.data.revision
      ? await db.from("app_junior_interviews").update(payload).eq("id", key.data.id).eq("revision", key.data.revision).select("id").maybeSingle()
      : await db.from("app_junior_interviews").insert({ ...payload, id: key.data.id, created_by: actor.id }).select("id").single();
    if (result.error) return { success: false, message: result.error.code === "23505" ? "รายการนี้ถูกบันทึกแล้ว กรุณาเปิดจากประวัติเพื่อแก้ไขต่อ" : "บันทึกไม่สำเร็จ กรุณาตรวจการเชื่อมต่อและการติดตั้งฐานข้อมูล แล้วลองอีกครั้ง ข้อมูลในฟอร์มยังอยู่" };
    if (!result.data) return { success: false, message: "รายการถูกแก้ไขจากหน้าต่างอื่นหรือถูกลบแล้ว กรุณาคัดลอกบันทึกไว้แล้วเปิดรายการใหม่" };
  } catch {
    return { success: false, message: "เชื่อมต่อไม่สำเร็จ ข้อมูลในฟอร์มยังอยู่ กรุณาลองบันทึกอีกครั้ง" };
  }
  revalidatePath(path);
  revalidatePath(`${path}/${key.data.id}`);
  return { success: true, revision, message: value.decision === "pending" ? "บันทึกฉบับร่างเรียบร้อยแล้ว" : "บันทึกผลสัมภาษณ์เรียบร้อยแล้ว" };
}

export async function deleteInterview(identity: unknown): Promise<{ success: boolean; message: string }> {
  const actor = await requireUser();
  if (!(await hasPageAccess(actor, "interviews"))) return { success: false, message: "คุณไม่มีสิทธิ์ลบการสัมภาษณ์" };
  const parsed = identitySchema.safeParse(identity);
  if (!parsed.success || !parsed.data.revision) return { success: false, message: "ไม่พบรายการที่ต้องการลบ" };
  try {
    const { data, error } = await getSupabaseAdmin().from("app_junior_interviews").delete()
      .eq("id", parsed.data.id).eq("revision", parsed.data.revision).select("id").maybeSingle();
    if (error) return { success: false, message: "ลบไม่สำเร็จ กรุณาลองใหม่" };
    if (!data) return { success: false, message: "รายการเปลี่ยนแปลงแล้ว กรุณาเปิดใหม่ก่อนลบ" };
  } catch { return { success: false, message: "เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่" }; }
  revalidatePath(path);
  return { success: true, message: "ลบรายการแล้ว" };
}
