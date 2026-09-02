"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  canAccessProject,
  canEditProjectTask,
  getProjectTask,
  isProjectMember,
} from "@/lib/project-tasks";

const path = "/dashboard/project-tasks";
const go = (target: string, type: "success" | "error", message: string) =>
  `${target}${target.includes("?") ? "&" : "?"}${type}=${encodeURIComponent(message)}`;
const schema = z.object({
  projectId: z.coerce.number().int().positive(),
  caseCode: z.string().trim().min(1).max(100),
  workType: z.enum(["feature", "fix_code", "edit_data", "optimize", "etc"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  assigneeId: z.coerce.number().int().positive(),
  status: z.enum(["todo", "in_progress", "blocked", "done"]),
  startDate: z.string().max(10),
  dueDate: z.string().max(10),
  note: z.string().max(10000),
  images: z.array(z.string().startsWith("data:image/").max(1_000_000)).max(5),
});

function parse(formData: FormData) {
  let images: unknown = [];
  try {
    images = JSON.parse(String(formData.get("images_b64") ?? "[]"));
  } catch {}
  return schema.safeParse({
    projectId: formData.get("project_id"),
    caseCode: formData.get("case_code"),
    workType: formData.get("work_type"),
    priority: formData.get("priority"),
    assigneeId: formData.get("assignee_id"),
    status: formData.get("status"),
    startDate: formData.get("start_date") ?? "",
    dueDate: formData.get("due_date") ?? "",
    note: formData.get("note") ?? "",
    images,
  });
}

export async function createProjectTask(formData: FormData) {
  const actor = await requireUser();
  const parsed = parse(formData);
  if (!parsed.success)
    redirect(go(path, "error", "กรุณากรอกข้อมูลงานให้ถูกต้อง"));
  if (!(await canAccessProject(actor, parsed.data.projectId)))
    redirect(go(path, "error", "คุณไม่ได้เป็นสมาชิกโปรเจกต์นี้"));
  if (!(await isProjectMember(parsed.data.projectId, parsed.data.assigneeId)))
    redirect(go(path, "error", "ผู้รับผิดชอบไม่ได้เป็นสมาชิกโปรเจกต์"));
  const { error } = await getSupabaseAdmin()
    .from("app_project_tasks")
    .insert({
      project_id: parsed.data.projectId,
      case_code: parsed.data.caseCode,
      work_type: parsed.data.workType,
      priority: parsed.data.priority,
      assignee_id: parsed.data.assigneeId,
      status: parsed.data.status,
      start_date: parsed.data.startDate || null,
      due_date: parsed.data.dueDate || null,
      note: parsed.data.note || null,
      images_b64: parsed.data.images,
      created_by: actor.id,
      updated_at: new Date().toISOString(),
    });
  if (error)
    redirect(
      go(
        path,
        "error",
        error.code === "23505"
          ? "รหัสงานนี้มีอยู่ในโปรเจกต์แล้ว"
          : "เพิ่มงานไม่สำเร็จ",
      ),
    );
  revalidatePath(path);
  redirect(
    go(
      `${path}?project=${parsed.data.projectId}`,
      "success",
      "เพิ่มงานเรียบร้อยแล้ว",
    ),
  );
}

export async function updateProjectTask(id: number, formData: FormData) {
  const actor = await requireUser();
  const task = await getProjectTask(id);
  const editPath = `${path}/${id}/edit`;
  if (
    !task ||
    !canEditProjectTask(actor, task) ||
    !(await canAccessProject(actor, task.project_id))
  )
    redirect(go(path, "error", "คุณไม่มีสิทธิ์แก้ไขงานนี้"));
  const parsed = parse(formData);
  if (!parsed.success)
    redirect(go(editPath, "error", "กรุณากรอกข้อมูลงานให้ถูกต้อง"));
  if (!(await canAccessProject(actor, parsed.data.projectId)))
    redirect(go(editPath, "error", "คุณไม่ได้เป็นสมาชิกโปรเจกต์นี้"));
  if (!(await isProjectMember(parsed.data.projectId, parsed.data.assigneeId)))
    redirect(go(editPath, "error", "ผู้รับผิดชอบไม่ได้เป็นสมาชิกโปรเจกต์"));
  const { error } = await getSupabaseAdmin()
    .from("app_project_tasks")
    .update({
      project_id: parsed.data.projectId,
      case_code: parsed.data.caseCode,
      work_type: parsed.data.workType,
      priority: parsed.data.priority,
      assignee_id: parsed.data.assigneeId,
      status: parsed.data.status,
      start_date: parsed.data.startDate || null,
      due_date: parsed.data.dueDate || null,
      note: parsed.data.note || null,
      images_b64: parsed.data.images,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) redirect(go(editPath, "error", "แก้ไขงานไม่สำเร็จ"));
  revalidatePath(path);
  redirect(
    go(
      `${path}?project=${parsed.data.projectId}`,
      "success",
      "แก้ไขงานเรียบร้อยแล้ว",
    ),
  );
}

export async function deleteProjectTask(id: number) {
  const actor = await requireUser();
  const task = await getProjectTask(id);
  if (
    !task ||
    !canEditProjectTask(actor, task) ||
    !(await canAccessProject(actor, task.project_id))
  )
    redirect(go(path, "error", "คุณไม่มีสิทธิ์ลบงานนี้"));
  const { error } = await getSupabaseAdmin()
    .from("app_project_tasks")
    .delete()
    .eq("id", id);
  if (error) redirect(go(path, "error", "ลบงานไม่สำเร็จ"));
  revalidatePath(path);
  redirect(
    go(`${path}?project=${task.project_id}`, "success", "ลบงานเรียบร้อยแล้ว"),
  );
}
