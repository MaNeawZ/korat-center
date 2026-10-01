import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import { canViewAllScrumProjects } from "@/lib/scrum";
import { isProjectMember } from "@/lib/project-tasks";
import type { AuthUser } from "@/lib/users";
import type { ScrumRecord } from "@/lib/scrum";

export async function canAccessScrumProject(actor: AuthUser, projectId: number) {
  if (!canViewAllScrumProjects(actor)) return isProjectMember(projectId, actor.id);
  const { data, error } = await getSupabaseAdmin().from("app_projects")
    .select("id").eq("id", projectId).maybeSingle();
  return !error && !!data;
}

export async function getScrumRecords(projectId: number, date: string) {
  const { data, error } = await getSupabaseAdmin().from("app_project_scrums")
    .select("*").eq("project_id", projectId).eq("scrum_date", date)
    .order("member_name", { ascending: true });
  return { records: (data ?? []) as ScrumRecord[], available: !error };
}
