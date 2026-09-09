import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase";
import { isWorkspaceUser } from "@/lib/access";
import type { AuthUser } from "@/lib/users";

export type ProjectTask = {
  id: number;
  project_id: number;
  case_code: string;
  work_type: "feature" | "fix_code" | "edit_data" | "optimize" | "etc";
  priority: "low" | "medium" | "high" | "urgent";
  assignee_id: number | null;
  status: "todo" | "in_progress" | "blocked" | "done";
  start_date: string | null;
  due_date: string | null;
  note: string | null;
  images_b64: string[];
  created_by: number;
  created_at: string;
  updated_at: string;
  app_users: { name: string } | null;
};

export function canEditProjectTask(
  user: AuthUser,
  task: Pick<ProjectTask, "assignee_id">,
) {
  return isWorkspaceUser(user.username) || task.assignee_id === user.id;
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
    .select("*,app_users!app_project_tasks_assignee_id_fkey(name)")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as ProjectTask[];
}

export async function getProjectTask(id: number) {
  const { data, error } = await getSupabaseAdmin()
    .from("app_project_tasks")
    .select("*,app_users!app_project_tasks_assignee_id_fkey(name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as ProjectTask | null;
}
