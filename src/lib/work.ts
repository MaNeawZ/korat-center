import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { AuthUser } from "@/lib/users";
import { isWorkspaceUser } from "@/lib/access";
export type Project = {
  id: number;
  name: string;
  description: string | null;
  status: string;
  start_date: string | null;
  due_date: string | null;
  created_by: number;
  app_project_members: {
    user_id: number;
    app_users: { name: string } | null;
  }[];
};
export type WorkLog = {
  id: number;
  user_id: number;
  project_id: number | null;
  visibility: "team" | "private";
  work_date: string;
  title: string;
  detail: string | null;
  status: string;
  minutes_spent: number;
  blocker: string | null;
  next_plan: string | null;
  app_users: { name: string } | null;
  app_projects: { name: string } | null;
};
export async function getVisibleProjects(user: AuthUser) {
  let projectIds: number[] | null = null;
  if (
    !isWorkspaceUser(user.username) &&
    user.role !== "superadmin" &&
    user.role !== "admin"
  ) {
    const { data } = await getSupabaseAdmin()
      .from("app_project_members")
      .select("project_id")
      .eq("user_id", user.id);
    projectIds = (data ?? []).map((item) => item.project_id);
    if (!projectIds.length) return [];
  }
  let q = getSupabaseAdmin()
    .from("app_projects")
    .select("*,app_project_members(user_id,app_users(name))")
    .order("created_at", { ascending: false });
  if (projectIds) q = q.in("id", projectIds);
  const { data, error } = await q;
  if (error) throw error;
  return data as Project[];
}
export async function getMyLogs(id: number) {
  const { data, error } = await getSupabaseAdmin()
    .from("app_work_logs")
    .select("*,app_users(name),app_projects(name)")
    .eq("user_id", id)
    .eq("visibility", "private")
    .order("work_date", { ascending: false });
  if (error) throw error;
  return data as WorkLog[];
}
export async function getMyLog(logId: number, userId: number) {
  const { data, error } = await getSupabaseAdmin()
    .from("app_work_logs")
    .select("*,app_users(name),app_projects(name)")
    .eq("id", logId)
    .eq("user_id", userId)
    .eq("visibility", "private")
    .maybeSingle();
  if (error) throw error;
  return data as WorkLog | null;
}
export async function getTeamTimeline(user: AuthUser) {
  let ids: number[] | null = null;
  if (
    !isWorkspaceUser(user.username) &&
    user.role !== "superadmin" &&
    user.role !== "admin"
  ) {
    const { data } = await getSupabaseAdmin()
      .from("app_project_members")
      .select("project_id")
      .eq("user_id", user.id);
    ids = (data ?? []).map((x) => x.project_id);
    if (!ids.length) return [];
  }
  let q = getSupabaseAdmin()
    .from("app_work_logs")
    .select("*,app_users(name),app_projects(name)")
    .eq("visibility", "team")
    .order("work_date", { ascending: false })
    .limit(200);
  if (ids) q = q.in("project_id", ids);
  const { data, error } = await q;
  if (error) throw error;
  return data as WorkLog[];
}
