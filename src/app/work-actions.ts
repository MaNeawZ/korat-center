"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isWorkspaceUser } from "@/lib/access";
const go = (p: string, t: "success" | "error", m: string) =>
  `${p}?${t}=${encodeURIComponent(m)}`;
export async function createProject(fd: FormData) {
  const u = await requireUser();
  if (!isWorkspaceUser(u.username))
    redirect(go("/dashboard/projects", "error", "คุณไม่มีสิทธิ์สร้างโปรเจกต์"));
  const s = z
    .object({
      name: z.string().trim().min(1).max(150),
      description: z.string().max(5000),
      status: z.enum(["planning", "active", "on_hold", "done"]),
      start: z.string(),
      due: z.string(),
    })
    .safeParse({
      name: fd.get("name"),
      description: fd.get("description") ?? "",
      status: fd.get("status"),
      start: fd.get("start_date") ?? "",
      due: fd.get("due_date") ?? "",
    });
  if (!s.success)
    redirect(go("/dashboard/projects", "error", "ข้อมูลโปรเจกต์ไม่ถูกต้อง"));
  const db = getSupabaseAdmin(),
    { data, error } = await db
      .from("app_projects")
      .insert({
        name: s.data.name,
        description: s.data.description || null,
        status: s.data.status,
        start_date: s.data.start || null,
        due_date: s.data.due || null,
        created_by: u.id,
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();
  if (error || !data)
    redirect(go("/dashboard/projects", "error", "สร้างโปรเจกต์ไม่สำเร็จ"));
  const ids = [u.id, ...fd.getAll("member_ids").map(Number)].filter(
    (v, i, a) => Number.isInteger(v) && a.indexOf(v) === i,
  );
  await db
    .from("app_project_members")
    .insert(ids.map((user_id) => ({ project_id: data.id, user_id })));
  revalidatePath("/dashboard/projects");
  redirect(go("/dashboard/projects", "success", "สร้างโปรเจกต์เรียบร้อยแล้ว"));
}
export async function updateProjectMembers(projectId: number, fd: FormData) {
  const actor = await requireUser();
  const memberPath = `/dashboard/projects/${projectId}/members`;
  if (!isWorkspaceUser(actor.username))
    redirect(
      go("/dashboard/projects", "error", "คุณไม่มีสิทธิ์จัดการสมาชิกโปรเจกต์"),
    );
  const requestedIds = [...new Set(fd.getAll("member_ids").map(Number))].filter(
    (id) => Number.isInteger(id) && id > 0,
  );
  if (!requestedIds.length)
    redirect(go(memberPath, "error", "โปรเจกต์ต้องมีสมาชิกอย่างน้อย 1 คน"));
  const db = getSupabaseAdmin();
  const { data: validUsers, error: usersError } = await db
    .from("app_users")
    .select("id")
    .in("id", requestedIds);
  if (usersError || validUsers?.length !== requestedIds.length)
    redirect(go(memberPath, "error", "พบข้อมูลสมาชิกที่ไม่ถูกต้อง"));
  const { data: existing, error: existingError } = await db
    .from("app_project_members")
    .select("user_id")
    .eq("project_id", projectId);
  if (existingError) redirect(go(memberPath, "error", "ไม่พบข้อมูลโปรเจกต์"));
  const existingIds = (existing ?? []).map((item) => item.user_id);
  const addedIds = requestedIds.filter((id) => !existingIds.includes(id));
  const removedIds = existingIds.filter((id) => !requestedIds.includes(id));
  if (removedIds.length) {
    const { data: assignedTasks, error: taskError } = await db
      .from("app_project_tasks")
      .select("id,app_project_task_assignees!inner(user_id)")
      .eq("project_id", projectId)
      .in("app_project_task_assignees.user_id", removedIds)
      .limit(1);
    if (taskError && taskError.code !== "42P01")
      redirect(go(memberPath, "error", "ตรวจสอบงานของสมาชิกไม่สำเร็จ"));
    if (assignedTasks?.length)
      redirect(
        go(
          memberPath,
          "error",
          "ไม่สามารถนำสมาชิกออกได้ เพราะยังมีงานที่มอบหมายอยู่ กรุณาเปลี่ยนผู้รับผิดชอบก่อน",
        ),
      );
  }
  if (addedIds.length) {
    const { error } = await db
      .from("app_project_members")
      .insert(addedIds.map((user_id) => ({ project_id: projectId, user_id })));
    if (error) redirect(go(memberPath, "error", "เพิ่มสมาชิกไม่สำเร็จ"));
  }
  if (removedIds.length) {
    const { error } = await db
      .from("app_project_members")
      .delete()
      .eq("project_id", projectId)
      .in("user_id", removedIds);
    if (error) redirect(go(memberPath, "error", "นำสมาชิกออกไม่สำเร็จ"));
  }
  revalidatePath("/dashboard/projects");
  revalidatePath("/dashboard/project-tasks");
  revalidatePath(memberPath);
  redirect(go(memberPath, "success", "อัปเดตสมาชิกโปรเจกต์เรียบร้อยแล้ว"));
}
export async function createWorkLog(fd: FormData) {
  const u = await requireUser();
  if (!isWorkspaceUser(u.username))
    redirect(go("/dashboard", "error", "คุณไม่มีสิทธิ์บันทึกงาน"));
  const visibility = fd.get("visibility") === "team" ? "team" : "private",
    projectId = Number(fd.get("project_id"));
  const s = z
    .object({
      title: z.string().trim().min(1).max(200),
      detail: z.string().max(10000),
      date: z.string().min(1),
      status: z.enum(["todo", "doing", "blocked", "done"]),
      minutes: z.coerce.number().int().min(0).max(1440),
      blocker: z.string().max(5000),
      next: z.string().max(5000),
    })
    .safeParse({
      title: fd.get("title"),
      detail: fd.get("detail") ?? "",
      date: fd.get("work_date"),
      status: fd.get("status"),
      minutes: fd.get("minutes_spent") ?? 0,
      blocker: fd.get("blocker") ?? "",
      next: fd.get("next_plan") ?? "",
    });
  const path =
    visibility === "private" ? "/dashboard/my-log" : "/dashboard/timeline";
  if (!s.success || (visibility === "team" && !Number.isInteger(projectId)))
    redirect(go(path, "error", "กรุณากรอกข้อมูลให้ครบ"));
  if (visibility === "team" && u.role !== "superadmin" && u.role !== "admin") {
    const { data } = await getSupabaseAdmin()
      .from("app_project_members")
      .select("user_id")
      .eq("project_id", projectId)
      .eq("user_id", u.id)
      .maybeSingle();
    if (!data) redirect(go(path, "error", "คุณไม่ได้เป็นสมาชิกโปรเจกต์นี้"));
  }
  const { error } = await getSupabaseAdmin()
    .from("app_work_logs")
    .insert({
      user_id: u.id,
      project_id: visibility === "team" ? projectId : null,
      visibility,
      work_date: s.data.date,
      title: s.data.title,
      detail: s.data.detail || null,
      status: s.data.status,
      minutes_spent: s.data.minutes,
      blocker: s.data.blocker || null,
      next_plan: s.data.next || null,
      updated_at: new Date().toISOString(),
    });
  if (error) redirect(go(path, "error", "บันทึกงานไม่สำเร็จ"));
  revalidatePath(path);
  redirect(go(path, "success", "บันทึกงานเรียบร้อยแล้ว"));
}
export async function updatePrivateWorkLog(id: number, fd: FormData) {
  const user = await requireUser();
  const editPath = `/dashboard/my-log/${id}/edit`;
  const parsed = z
    .object({
      title: z.string().trim().min(1).max(200),
      detail: z.string().max(10000),
      date: z.string().min(1),
      status: z.enum(["todo", "doing", "blocked", "done"]),
      minutes: z.coerce.number().int().min(0).max(1440),
      blocker: z.string().max(5000),
      next: z.string().max(5000),
    })
    .safeParse({
      title: fd.get("title"),
      detail: fd.get("detail") ?? "",
      date: fd.get("work_date"),
      status: fd.get("status"),
      minutes: fd.get("minutes_spent") ?? 0,
      blocker: fd.get("blocker") ?? "",
      next: fd.get("next_plan") ?? "",
    });
  if (!parsed.success)
    redirect(go(editPath, "error", "กรุณากรอกข้อมูลให้ถูกต้อง"));
  const db = getSupabaseAdmin();
  const { data: existing } = await db
    .from("app_work_logs")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("visibility", "private")
    .maybeSingle();
  if (!existing)
    redirect(
      go("/dashboard/my-log", "error", "ไม่พบบันทึกหรือคุณไม่มีสิทธิ์แก้ไข"),
    );
  const { error } = await db
    .from("app_work_logs")
    .update({
      work_date: parsed.data.date,
      title: parsed.data.title,
      detail: parsed.data.detail || null,
      status: parsed.data.status,
      minutes_spent: parsed.data.minutes,
      blocker: parsed.data.blocker || null,
      next_plan: parsed.data.next || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .eq("visibility", "private");
  if (error) redirect(go(editPath, "error", "แก้ไขบันทึกไม่สำเร็จ"));
  revalidatePath("/dashboard/my-log");
  redirect(go("/dashboard/my-log", "success", "แก้ไขบันทึกเรียบร้อยแล้ว"));
}
