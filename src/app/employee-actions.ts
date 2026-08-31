"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getEmployee } from "@/lib/employees";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isWorkspaceUser } from "@/lib/access";
const listPath = "/dashboard/employees";
const go = (path: string, type: "success" | "error", message: string) =>
  `${path}?${type}=${encodeURIComponent(message)}`;
const schema = z.object({
  id: z.string().trim().min(1).max(100),
  position: z.string().trim().min(1).max(150),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  nickname: z.string().trim().max(100),
  startDate: z.string().min(1),
  status: z.enum(["active", "resigned"]),
});
export async function createEmployee(formData: FormData) {
  const actor = await requireUser();
  const createPath = `${listPath}/new`;
  if (actor.role !== "center_head" && !isWorkspaceUser(actor.username))
    redirect(
      go(
        listPath,
        "error",
        "เฉพาะหัวหน้าศูนย์เท่านั้นที่เพิ่มข้อมูลพนักงานได้",
      ),
    );
  const parsed = schema.safeParse({
    id: formData.get("id"),
    position: formData.get("position_name"),
    firstName: formData.get("first_name"),
    lastName: formData.get("last_name"),
    nickname: formData.get("nick_name") ?? "",
    startDate: formData.get("start_date"),
    status: formData.get("status") ?? "active",
  });
  if (!parsed.success)
    redirect(go(createPath, "error", "กรุณากรอกข้อมูลพนักงานให้ครบถ้วน"));
  const { error } = await getSupabaseAdmin()
    .from("app_employees")
    .insert({
      id: parsed.data.id,
      position_name: parsed.data.position,
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      nick_name: parsed.data.nickname || null,
      start_date: parsed.data.startDate,
      status: parsed.data.status,
      updated_at: new Date().toISOString(),
    });
  if (error)
    redirect(
      go(
        createPath,
        "error",
        error.code === "23505"
          ? "รหัสพนักงานนี้มีอยู่แล้ว"
          : "เพิ่มข้อมูลพนักงานไม่สำเร็จ",
      ),
    );
  revalidatePath(listPath);
  redirect(go(listPath, "success", "เพิ่มข้อมูลพนักงานเรียบร้อยแล้ว"));
}
export async function updateEmployee(currentId: string, formData: FormData) {
  const actor = await requireUser(),
    editPath = `${listPath}/${encodeURIComponent(currentId)}/edit`;
  if (actor.role !== "center_head" && !isWorkspaceUser(actor.username))
    redirect(
      go(
        listPath,
        "error",
        "เฉพาะหัวหน้าศูนย์เท่านั้นที่แก้ไขข้อมูลพนักงานได้",
      ),
    );
  const current = await getEmployee(currentId);
  if (!current) redirect(go(listPath, "error", "ไม่พบข้อมูลพนักงาน"));
  const parsed = schema.safeParse({
    id: formData.get("id"),
    position: formData.get("position_name"),
    firstName: formData.get("first_name"),
    lastName: formData.get("last_name"),
    nickname: formData.get("nick_name") ?? "",
    startDate: formData.get("start_date"),
    status: formData.get("status"),
  });
  if (!parsed.success)
    redirect(go(editPath, "error", "กรุณากรอกข้อมูลพนักงานให้ครบถ้วน"));
  const { error } = await getSupabaseAdmin()
    .from("app_employees")
    .update({
      id: parsed.data.id,
      position_name: parsed.data.position,
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      nick_name: parsed.data.nickname || null,
      start_date: parsed.data.startDate,
      status: parsed.data.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", currentId);
  if (error) {
    const message =
      error.code === "23505"
        ? "รหัสพนักงานนี้มีอยู่แล้ว"
        : "แก้ไขข้อมูลพนักงานไม่สำเร็จ";
    redirect(go(editPath, "error", message));
  }
  revalidatePath(listPath);
  revalidatePath("/dashboard/resigned-employees");
  const destination =
    parsed.data.status === "resigned"
      ? "/dashboard/resigned-employees"
      : listPath;
  redirect(go(destination, "success", "แก้ไขข้อมูลพนักงานเรียบร้อยแล้ว"));
}
