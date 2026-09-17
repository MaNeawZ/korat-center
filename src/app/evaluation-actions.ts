"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { canAccessHr } from "@/lib/access";
import { evaluationPositions } from "@/lib/evaluation-positions";
const path = "/dashboard/evaluations";
const go = (type: "success" | "error", message: string) =>
  `${path}?${type}=${encodeURIComponent(message)}`;
const schema = z.object({
  round: z.coerce.number().refine((v) => [7, 15, 30, 90].includes(v)),
  date: z.string().min(1),
  time: z.string().min(1),
  code: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(150),
  position: z.enum(evaluationPositions),
  details: z.string().trim().min(1).max(20000),
});
function parseEvaluation(formData: FormData) {
  const parsed = schema.safeParse({
    round: formData.get("evaluation_round"),
    date: formData.get("evaluation_date"),
    time: formData.get("evaluation_time"),
    code: formData.get("employee_code"),
    name: formData.get("employee_name"),
    position: formData.get("employee_position"),
    details: formData.get("evaluation_details"),
  });
  return parsed;
}
export async function createEvaluation(formData: FormData) {
  const actor = await requireUser();
  if (!canAccessHr(actor.role, actor.username))
    redirect(go("error", "คุณไม่มีสิทธิ์บันทึกผลประเมิน"));
  const parsed = parseEvaluation(formData);
  if (!parsed.success) redirect(go("error", "กรุณากรอกข้อมูลการประเมินให้ครบ"));
  const { error } = await getSupabaseAdmin()
    .from("app_employee_evaluations")
    .insert({
      evaluation_round: parsed.data.round,
      evaluation_date: parsed.data.date,
      evaluation_time: parsed.data.time,
      employee_code: parsed.data.code,
      employee_name: parsed.data.name,
      employee_position: parsed.data.position,
      evaluation_details: parsed.data.details,
      evaluator_id: actor.id,
      updated_at: new Date().toISOString(),
    });
  if (error) redirect(go("error", "บันทึกผลประเมินไม่สำเร็จ"));
  revalidatePath(path);
  redirect(go("success", "บันทึกผลประเมินเรียบร้อยแล้ว"));
}
export async function updateEvaluation(id: number, formData: FormData) {
  const actor = await requireUser();
  if (!canAccessHr(actor.role, actor.username))
    redirect(go("error", "คุณไม่มีสิทธิ์แก้ไขผลประเมิน"));
  if (!Number.isSafeInteger(id) || id <= 0)
    redirect(go("error", "ไม่พบผลประเมินที่ต้องการแก้ไข"));
  const parsed = parseEvaluation(formData);
  if (!parsed.success)
    redirect(`${go("error", "กรุณากรอกข้อมูลการประเมินให้ครบ")}&edit=${id}#evaluation-form`);
  const { data, error } = await getSupabaseAdmin()
    .from("app_employee_evaluations")
    .update({
      evaluation_round: parsed.data.round,
      evaluation_date: parsed.data.date,
      evaluation_time: parsed.data.time,
      employee_code: parsed.data.code,
      employee_name: parsed.data.name,
      employee_position: parsed.data.position,
      evaluation_details: parsed.data.details,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error)
    redirect(`${go("error", "แก้ไขผลประเมินไม่สำเร็จ")}&edit=${id}#evaluation-form`);
  if (!data) redirect(go("error", "ไม่พบผลประเมินที่ต้องการแก้ไข"));
  revalidatePath(path);
  redirect(`${go("success", "แก้ไขผลประเมินเรียบร้อยแล้ว")}#evaluation-history`);
}
export async function deleteEvaluation(id: number) {
  const actor = await requireUser();
  if (!canAccessHr(actor.role, actor.username))
    redirect(go("error", "คุณไม่มีสิทธิ์ลบผลประเมิน"));
  const { error } = await getSupabaseAdmin()
    .from("app_employee_evaluations")
    .delete()
    .eq("id", id);
  if (error) redirect(go("error", "ลบผลประเมินไม่สำเร็จ"));
  revalidatePath(path);
  redirect(go("success", "ลบผลประเมินเรียบร้อยแล้ว"));
}
