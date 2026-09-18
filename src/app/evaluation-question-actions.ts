"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { canAccessHr } from "@/lib/access";
import { hasPageAccess } from "@/lib/page-access";
import { getSupabaseAdmin } from "@/lib/supabase";
import { evaluationQuestionGroupIds, type EvaluationQuestionResult } from "@/lib/evaluation-question-bank";

const path = "/dashboard/evaluations";
const questionSchema = z.object({
  groupId: z.enum(evaluationQuestionGroupIds),
  text: z.string().max(4000).transform((value) => value.replace(/\s+/gu, " ").trim())
    .pipe(z.string().min(1).max(1000)),
  guidance: z.string().trim().max(2000),
});
const identitySchema = z.object({ id: z.string().trim().min(1).max(100), revision: z.uuid() });

async function canManageQuestions() {
  const actor = await requireUser();
  return canAccessHr(actor.role, actor.username) && await hasPageAccess(actor, "evaluations");
}

function failure(code?: string): EvaluationQuestionResult {
  return {
    success: false,
    message: code === "23505"
      ? "มีคำถามนี้ในหมวดแล้ว กรุณาใช้คำถามอื่น"
      : code === "42P01" || code === "PGRST205"
        ? "การจัดการคำถามยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ"
        : "บันทึกคำถามไม่สำเร็จ กรุณาลองใหม่ ข้อมูลที่กรอกยังอยู่",
  };
}

function conflict(): EvaluationQuestionResult {
  revalidatePath(path);
  return { success: false, message: "คำถามนี้ถูกแก้ไขหรือลบแล้ว กรุณาปิดหน้าต่างแล้วเลือกคำถามใหม่อีกครั้ง" };
}

export async function createEvaluationQuestion(input: unknown): Promise<EvaluationQuestionResult> {
  if (!(await canManageQuestions())) return { success: false, message: "คุณไม่มีสิทธิ์จัดการคำถาม" };
  const parsed = questionSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: "กรุณาระบุหมวด คำถามไม่เกิน 1,000 ตัวอักษร และแนวคำตอบไม่เกิน 2,000 ตัวอักษร" };
  try {
    const { groupId, text, guidance } = parsed.data;
    const { data, error } = await getSupabaseAdmin().from("app_evaluation_questions")
      .insert({ group_id: groupId, text, guidance }).select("id").single();
    if (error || !data) return failure(error?.code);
    revalidatePath(path);
    return { success: true, message: "เพิ่มคำถามเรียบร้อยแล้ว" };
  } catch { return failure(); }
}

export async function updateEvaluationQuestion(input: unknown): Promise<EvaluationQuestionResult> {
  if (!(await canManageQuestions())) return { success: false, message: "คุณไม่มีสิทธิ์จัดการคำถาม" };
  const parsed = questionSchema.extend(identitySchema.shape).safeParse(input);
  if (!parsed.success) return { success: false, message: "กรุณาตรวจสอบคำถามและแนวคำตอบให้ถูกต้อง" };
  try {
    const { id, revision, groupId, text, guidance } = parsed.data;
    const { data, error } = await getSupabaseAdmin().from("app_evaluation_questions")
      .update({ text, guidance, revision: randomUUID() })
      .eq("id", id).eq("group_id", groupId).eq("revision", revision).eq("is_active", true)
      .select("id").maybeSingle();
    if (error) return failure(error.code);
    if (!data) return conflict();
    revalidatePath(path);
    return { success: true, message: "แก้ไขคำถามเรียบร้อยแล้ว" };
  } catch { return failure(); }
}

export async function deleteEvaluationQuestion(input: unknown): Promise<EvaluationQuestionResult> {
  if (!(await canManageQuestions())) return { success: false, message: "คุณไม่มีสิทธิ์จัดการคำถาม" };
  const parsed = identitySchema.safeParse(input);
  if (!parsed.success) return { success: false, message: "ไม่พบคำถามที่ต้องการลบ" };
  try {
    const { id, revision } = parsed.data;
    const { data, error } = await getSupabaseAdmin().from("app_evaluation_questions")
      .update({ is_active: false, revision: randomUUID() })
      .eq("id", id).eq("revision", revision).eq("is_active", true)
      .select("id").maybeSingle();
    if (error) return failure(error.code);
    if (!data) return conflict();
    revalidatePath(path);
    return { success: true, message: "ลบคำถามเรียบร้อยแล้ว" };
  } catch { return failure(); }
}
