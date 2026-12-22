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
  const seeAll = isWorkspaceUser(user.username) || user.role === "superadmin" || user.role === "admin";
  const fields = "id,name,description,status,start_date,due_date,created_by,app_project_members(user_id,app_users(name))";
  // Filter projects by membership without filtering the roster used by the task and Scrum forms.
  const query = getSupabaseAdmin()
    .from("app_projects")
    .select(seeAll ? fields : fields + ",access:app_project_members!inner()")
    .order("created_at", { ascending: false });
  if (!seeAll) query.eq("access.user_id", user.id);
  const { data, error } = await query.returns<Project[]>();
  if (error) throw error;
  return data ?? [];
}
export async function getMyLogs(id: number, from: number, to: number) {
  const { data, error, count } = await getSupabaseAdmin()
    .from("app_work_logs")
    .select("id,work_date,title,detail,status,minutes_spent,blocker,next_plan", { count: "exact" })
    .eq("user_id", id)
    .eq("visibility", "private")
    .order("work_date", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return { logs: data ?? [], count: count ?? 0 };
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
