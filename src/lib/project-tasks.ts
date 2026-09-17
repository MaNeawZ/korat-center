import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase";
import { isWorkspaceUser } from "@/lib/access";
import type { AuthUser } from "@/lib/users";

export type ProjectTask = {
  id: number;
  project_id: number;
  case_code: string;
  work_type: "feature" | "fix_code" | "edit_data" | "optimize" | "etc" | "defect";
  priority: "low" | "medium" | "high" | "urgent";
  assignees: { user_id: number; app_users: { name: string } | null }[];
  status: "todo" | "in_progress" | "blocked" | "done";
  start_date: string | null;
  due_date: string | null;
  note: string | null;
  additional_details: string | null;
  images_b64: string[];
  created_by: number;
  created_at: string;
  updated_at: string;
};

export function canEditProjectTask(
  user: AuthUser,
  task: Pick<ProjectTask, "assignees">,
) {
  return isWorkspaceUser(user.username) || task.assignees.some((assignee) => assignee.user_id === user.id);
}

export async function canAccessProject(user: AuthUser, projectId: number) {
  if (isWorkspaceUser(user.username)) return true;
  const { data } = await getSupabaseAdmin()
    .from("app_project_members")
    .select("user_id")
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();
  return Boolean(data);
}

export async function isProjectMember(projectId: number, userId: number) {
  const { data } = await getSupabaseAdmin()
    .from("app_project_members")
    .select("user_id")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data);
}

export async function getProjectTasks(projectId: number) {
  const { data, error } = await getSupabaseAdmin()
    .from("app_project_tasks")
    .select("*,assignees:app_project_task_assignees(user_id,app_users(name))")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as ProjectTask[];
}

export async function getProjectTask(id: number) {
  const { data, error } = await getSupabaseAdmin()
    .from("app_project_tasks")
    .select("*,assignees:app_project_task_assignees(user_id,app_users(name))")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as ProjectTask | null;
}

export type AssignedTaskNotification = Pick<
  ProjectTask,
  "id" | "case_code" | "status" | "due_date"
> & { app_projects: { name: string } | null };

export async function getAssignedTaskNotifications(user: AuthUser) {
  const db = getSupabaseAdmin();
  let query = db
    .from("app_project_tasks")
    .select("id,case_code,status,due_date,app_projects(name),app_project_task_assignees!inner(user_id)")
    .eq("app_project_task_assignees.user_id", user.id)
    .neq("status", "done")
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false });

  // Match the project access check on the destination task page.
  if (!isWorkspaceUser(user.username)) {
    const { data: memberships, error } = await db
      .from("app_project_members")
      .select("project_id")
      .eq("user_id", user.id);
    if (error) throw error;
    if (!memberships?.length) return [];
    query = query.in("project_id", memberships.map((member) => member.project_id));
  }

  const { data, error } = await query.returns<AssignedTaskNotification[]>();
  if (error) throw error;
  return data ?? [];
}
