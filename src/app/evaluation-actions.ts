"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { canAccessHr } from "@/lib/access";
const path = "/dashboard/evaluations";
const go = (type: "success" | "error", message: string) =>
  `${path}?${type}=${encodeURIComponent(message)}`;
const schema = z.object({
  round: z.coerce.number().refine((v) => [7, 15, 30, 90].includes(v)),
  date: z.string().min(1),
  time: z.string().min(1),
  code: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(150),
  details: z.string().trim().min(1).max(20000),
});
export async function createEvaluation(formData: FormData) {
  const actor = await requireUser();
  if (!canAccessHr(actor.role, actor.username))
    redirect(go("error", "คุณไม่มีสิทธิ์บันทึกผลประเมิน"));
  const parsed = schema.safeParse({
    round: formData.get("evaluation_round"),
    date: formData.get("evaluation_date"),
    time: formData.get("evaluation_time"),
    code: formData.get("employee_code"),
    name: formData.get("employee_name"),
    details: formData.get("evaluation_details"),
  });
  if (!parsed.success) redirect(go("error", "กรุณากรอกข้อมูลการประเมินให้ครบ"));
  const { error } = await getSupabaseAdmin()
    .from("app_employee_evaluations")
    .insert({
      evaluation_round: parsed.data.round,
      evaluation_date: parsed.data.date,
      evaluation_time: parsed.data.time,
      employee_code: parsed.data.code,
      employee_name: parsed.data.name,
      evaluation_details: parsed.data.details,
      evaluator_id: actor.id,
      updated_at: new Date().toISOString(),
    });
  if (error) redirect(go("error", "บันทึกผลประเมินไม่สำเร็จ"));
  revalidatePath(path);
  redirect(go("success", "บันทึกผลประเมินเรียบร้อยแล้ว"));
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
