"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getEmployee } from "@/lib/employees";
import { getSupabaseAdmin } from "@/lib/supabase";
import { canAccessHr } from "@/lib/access";
const path = "/dashboard/resignations",
  go = (type: "success" | "error", message: string) =>
    `${path}?${type}=${encodeURIComponent(message)}`;
const schema = z.object({
  center: z.string().trim().min(1).max(150),
  code: z.string().trim().min(1).max(50),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  nickname: z.string().trim().max(100),
  tenureYears: z.coerce.number().int().min(0).max(100),
  tenureMonths: z.coerce.number().int().min(0).max(11),
  department: z.enum(["Dev", "BA", "UX", "UI", "DevOp", "Tester"]),
  responsibility: z.string().trim().min(1).max(10000),
  jv: z.string().trim().min(1).max(150),
  reason: z.string().trim().min(1).max(10000),
  lastDate: z.string().min(1),
});
export async function lookupEmployeeForResignation(code: string) {
  const actor = await requireUser();
  if (!canAccessHr(actor.role, actor.username))
    return { found: false as const, error: "คุณไม่มีสิทธิ์ค้นหาข้อมูลพนักงาน" };

  const employeeCode = code.trim();
  if (!employeeCode)
    return { found: false as const, error: "กรุณากรอกรหัสพนักงาน" };

  const employee = await getEmployee(employeeCode);
  if (!employee) return { found: false as const, error: "ไม่พบข้อมูลพนักงาน" };

  const startDateValue = String(employee.start_date);
  const start = /^\d{4}-\d{2}-\d{2}$/.test(startDateValue)
    ? new Date(`${startDateValue}T00:00:00+07:00`)
    : new Date(startDateValue);
  if (Number.isNaN(start.getTime()))
    return {
      found: false as const,
      error: "รูปแบบวันที่เริ่มงานไม่ถูกต้อง กรุณากรอกอายุงานเอง",
    };
  const today = new Date();
  let tenureMonths =
    (today.getFullYear() - start.getFullYear()) * 12 +
    today.getMonth() -
    start.getMonth();
  if (today.getDate() < start.getDate()) tenureMonths -= 1;

  const totalMonths = Math.max(0, tenureMonths);

  return {
    found: true as const,
    employee: {
      firstName: employee.first_name,
      lastName: employee.last_name,
      nickname: employee.nick_name ?? "",
      tenureYears: Math.floor(totalMonths / 12),
      tenureMonths: totalMonths % 12,
    },
  };
}
export async function createResignation(formData: FormData) {
  const actor = await requireUser();
  if (!canAccessHr(actor.role, actor.username))
    redirect(go("error", "คุณไม่มีสิทธิ์บันทึกข้อมูลพนักงานลาออก"));
  const parsed = schema.safeParse({
    center: formData.get("center_name"),
    code: formData.get("employee_code"),
    firstName: formData.get("first_name"),
    lastName: formData.get("last_name"),
    nickname: formData.get("nickname") ?? "",
    tenureYears: formData.get("tenure_years"),
    tenureMonths: formData.get("tenure_months"),
    department: formData.get("department"),
    responsibility: formData.get("responsibility"),
    jv: formData.get("jv_name"),
    reason: formData.get("resignation_reason"),
    lastDate: formData.get("last_working_date"),
  });
  if (!parsed.success)
    redirect(go("error", "กรุณากรอกข้อมูลพนักงานลาออกให้ครบถ้วน"));
  const { error } = await getSupabaseAdmin()
    .from("app_employee_resignations")
    .insert({
      center_name: parsed.data.center,
      employee_code: parsed.data.code,
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      nickname: parsed.data.nickname || null,
      tenure_months: parsed.data.tenureYears * 12 + parsed.data.tenureMonths,
      department: parsed.data.department,
      responsibility: parsed.data.responsibility,
      jv_name: parsed.data.jv,
      resignation_reason: parsed.data.reason,
      last_working_date: parsed.data.lastDate,
      reported_by: actor.id,
      updated_at: new Date().toISOString(),
    });
  if (error) redirect(go("error", "บันทึกข้อมูลไม่สำเร็จ"));
  revalidatePath(path);
  revalidatePath("/dashboard/resigned-employees");
  redirect(go("success", "บันทึกพนักงานลาออกเรียบร้อยแล้ว"));
}
export async function updateResignation(id: number, formData: FormData) {
  const actor = await requireUser();
  const editPath = `/dashboard/resigned-employees/${id}/edit`;
  if (!canAccessHr(actor.role, actor.username))
    redirect(
      `${editPath}?error=${encodeURIComponent("คุณไม่มีสิทธิ์แก้ไขข้อมูล")}`,
    );
  const parsed = schema.safeParse({
    center: formData.get("center_name"),
    code: formData.get("employee_code"),
    firstName: formData.get("first_name"),
    lastName: formData.get("last_name"),
    nickname: formData.get("nickname") ?? "",
    tenureYears: formData.get("tenure_years"),
    tenureMonths: formData.get("tenure_months"),
    department: formData.get("department"),
    responsibility: formData.get("responsibility"),
    jv: formData.get("jv_name"),
    reason: formData.get("resignation_reason"),
    lastDate: formData.get("last_working_date"),
  });
  if (!parsed.success)
    redirect(
      `${editPath}?error=${encodeURIComponent("กรุณากรอกข้อมูลให้ครบถ้วน")}`,
    );
  const { error } = await getSupabaseAdmin()
    .from("app_employee_resignations")
    .update({
      center_name: parsed.data.center,
      employee_code: parsed.data.code,
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      nickname: parsed.data.nickname || null,
      tenure_months: parsed.data.tenureYears * 12 + parsed.data.tenureMonths,
      department: parsed.data.department,
      responsibility: parsed.data.responsibility,
      jv_name: parsed.data.jv,
      resignation_reason: parsed.data.reason,
      last_working_date: parsed.data.lastDate,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error)
    redirect(`${editPath}?error=${encodeURIComponent("แก้ไขข้อมูลไม่สำเร็จ")}`);
  revalidatePath("/dashboard/resigned-employees");
  revalidatePath(path);
  redirect(
    `/dashboard/resigned-employees?success=${encodeURIComponent("แก้ไขข้อมูลเรียบร้อยแล้ว")}`,
  );
}
export async function deleteResignation(id: number) {
  const actor = await requireUser();
  if (!canAccessHr(actor.role, actor.username))
    redirect(go("error", "คุณไม่มีสิทธิ์ลบข้อมูลนี้"));
  const { error } = await getSupabaseAdmin()
    .from("app_employee_resignations")
    .delete()
    .eq("id", id);
  if (error) redirect(go("error", "ลบข้อมูลไม่สำเร็จ"));
  revalidatePath(path);
  redirect(go("success", "ลบข้อมูลเรียบร้อยแล้ว"));
}
