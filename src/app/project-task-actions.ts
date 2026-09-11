"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { sendProjectTaskToDiscord } from "@/lib/discord";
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
  workType: z.enum(["feature", "fix_code", "edit_data", "optimize", "etc", "defect"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  assigneeId: z.union([
    z.literal("unassigned").transform(() => null),
    z.coerce.number().int().positive(),
  ]),
  status: z.enum(["todo", "in_progress", "blocked", "done"]),
  startDate: z.string().max(10),
  dueDate: z.string().max(10),
  note: z.string().max(10000),
});

function parse(formData: FormData) {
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
  });
}

function getFiles(formData: FormData) {
  const files = formData
    .getAll("attachments")
    .filter((value): value is File => value instanceof File && value.size > 0);
  const totalSize = files.reduce((total, file) => total + file.size, 0);
  if (files.length > 5 || totalSize > 5_000_000)
    throw new Error("FILES_TOO_LARGE");
  return files;
}

async function getDiscordContext(projectId: number, assigneeId: number | null) {
  const db = getSupabaseAdmin();
  const [{ data: project }, { data: assignee }] = await Promise.all([
    db.from("app_projects").select("name").eq("id", projectId).single(),
    assigneeId === null
      ? Promise.resolve({ data: { name: "รอผู้รับผิดชอบ", discord_user_id: null } })
      : db.from("app_users").select("name,discord_user_id").eq("id", assigneeId).single(),
  ]);
  if (!project || !assignee) throw new Error("DISCORD_CONTEXT_NOT_FOUND");
  return {
    projectName: project.name,
    assigneeName: assignee.name,
    assigneeDiscordUserId: assignee.discord_user_id,
  };
}

async function notifyDiscord(
  formData: FormData,
  data: z.infer<typeof schema>,
  submittedBy: string,
  previousStatus?: string,
) {
  const files = getFiles(formData);
  const context = await getDiscordContext(data.projectId, data.assigneeId);
  return sendProjectTaskToDiscord({
    ...context,
    caseCode: data.caseCode,
    workType: data.workType,
    priority: data.priority,
    status: data.status,
    previousStatus,
    note: data.note,
    startDate: data.startDate,
    dueDate: data.dueDate,
    submittedBy,
    files,
  });
}

export async function createProjectTask(formData: FormData) {
  const actor = await requireUser();
  const parsed = parse(formData);
  if (!parsed.success)
    redirect(go(path, "error", "กรุณากรอกข้อมูลงานให้ถูกต้อง"));
  if (!(await canAccessProject(actor, parsed.data.projectId)))
    redirect(go(path, "error", "คุณไม่ได้เป็นสมาชิกโปรเจกต์นี้"));
  if (parsed.data.assigneeId !== null && !(await isProjectMember(parsed.data.projectId, parsed.data.assigneeId)))
    redirect(go(path, "error", "ผู้รับผิดชอบไม่ได้เป็นสมาชิกโปรเจกต์"));
  const db = getSupabaseAdmin();
  const { data: task, error } = await db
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
      images_b64: [],
      created_by: actor.id,
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !task)
    redirect(
      go(
        path,
        "error",
        error.code === "23505"
          ? "รหัสงานนี้มีอยู่ในโปรเจกต์แล้ว"
          : "เพิ่มงานไม่สำเร็จ",
      ),
    );
  let discordMessageUrl: string;
  try {
    discordMessageUrl = await notifyDiscord(formData, parsed.data, actor.name);
  } catch (discordError) {
    await db.from("app_project_tasks").delete().eq("id", task.id);
    const message =
      discordError instanceof Error &&
      discordError.message === "DISCORD_WEBHOOK_NOT_CONFIGURED"
        ? "โปรเจกต์นี้ยังไม่ได้ตั้งค่า Discord Channel"
        : discordError instanceof Error &&
            discordError.message === "FILES_TOO_LARGE"
          ? "ไฟล์แนบต้องไม่เกิน 5 ไฟล์ และรวมไม่เกิน 5 MB"
          : "ส่งรายละเอียดงานไป Discord ไม่สำเร็จ";
    redirect(go(path, "error", message));
  }
  const { error: linkError } = await db
    .from("app_project_tasks")
    .update({ images_b64: [discordMessageUrl] })
    .eq("id", task.id);
  if (linkError)
    redirect(go(path, "error", "บันทึกลิงก์ข้อความ Discord ไม่สำเร็จ"));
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
  if (parsed.data.assigneeId !== null && !(await isProjectMember(parsed.data.projectId, parsed.data.assigneeId)))
    redirect(go(editPath, "error", "ผู้รับผิดชอบไม่ได้เป็นสมาชิกโปรเจกต์"));
  try {
    getFiles(formData);
  } catch {
    redirect(go(editPath, "error", "ไฟล์แนบต้องไม่เกิน 5 ไฟล์ และรวมไม่เกิน 5 MB"));
  }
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
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) redirect(go(editPath, "error", "แก้ไขงานไม่สำเร็จ"));
  const target = `${path}?project=${parsed.data.projectId}`;
  let discordMessageUrl: string;
  try {
    discordMessageUrl = await notifyDiscord(
      formData,
      parsed.data,
      actor.name,
      task.status !== parsed.data.status ? task.status : undefined,
    );
  } catch {
    revalidatePath(path);
    redirect(go(target, "error", "บันทึกงานแล้ว แต่ส่งแจ้งเตือนไป Discord ไม่สำเร็จ"));
  }
  const { error: linkError } = await getSupabaseAdmin()
    .from("app_project_tasks")
    .update({ images_b64: [discordMessageUrl, ...task.images_b64] })
    .eq("id", id);
  if (linkError) {
    revalidatePath(path);
    redirect(go(target, "error", "บันทึกงานและแจ้ง Discord แล้ว แต่บันทึกลิงก์ข้อความไม่สำเร็จ"));
  }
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
