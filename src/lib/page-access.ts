import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isWorkspaceUser } from "@/lib/access";
import { pageCatalog, pageKeys, type PageKey } from "@/lib/page-catalog";
import type { AuthUser } from "@/lib/users";

const defaults: Record<string, PageKey[]> = {
  superadmin: [
    "scrum",
    "black_room",
    "users",
    "project_tasks",
    "evaluations",
    "interviews",
    "employees",
    "seating",
    "resigned_employees",
    "resignations",
    "leave_dashboard",
    "top_sick_leave",
    "employee_leave_history",
    "leave_import",
  ],
  admin: ["users", "project_tasks", "scrum", "black_room"],
  hr: [
    "scrum",
    "project_tasks",
    "evaluations",
    "interviews",
    "employees",
    "seating",
    "resigned_employees",
    "resignations",
    "leave_dashboard",
    "top_sick_leave",
    "employee_leave_history",
    "leave_import",
  ],
  center_head: [
    "scrum",
    "project_tasks",
    "evaluations",
    "interviews",
    "employees",
    "seating",
    "resigned_employees",
    "resignations",
    "leave_dashboard",
    "top_sick_leave",
    "employee_leave_history",
    "leave_import",
  ],
  normal: ["project_tasks", "scrum"],
};

export const getAllowedPageKeys = cache(async (
  user: AuthUser,
): Promise<PageKey[]> => {
  if (isWorkspaceUser(user.username)) return [...pageKeys];
  const db = getSupabaseAdmin();
  const [
    { data: roleRows, error: roleError },
    { data: userRows, error: userError },
  ] = await Promise.all([
    db
      .from("app_role_page_permissions")
      .select("page_key,can_view")
      .eq("role", user.role),
    db
      .from("app_user_page_permissions")
      .select("page_key,can_view")
      .eq("user_id", user.id),
  ]);
  if (roleError || userError) return defaults[user.role] ?? [];
  const allowed = new Set<PageKey>();
  for (const row of roleRows ?? [])
    if (row.can_view && pageKeys.includes(row.page_key as PageKey))
      allowed.add(row.page_key as PageKey);
  for (const row of userRows ?? []) {
    if (!pageKeys.includes(row.page_key as PageKey)) continue;
    if (row.can_view) allowed.add(row.page_key as PageKey);
    else allowed.delete(row.page_key as PageKey);
  }
  return [...allowed];
});

export async function hasPageAccess(user: AuthUser, pageKey: PageKey) {
  return (await getAllowedPageKeys(user)).includes(pageKey);
}

export async function getLandingPageHref(user: AuthUser) {
  const allowed = await getAllowedPageKeys(user);
  return (
    pageCatalog.find((page) => allowed.includes(page.key))?.href ??
    "/dashboard/no-access"
  );
}

export async function requirePageAccess(user: AuthUser, pageKey: PageKey) {
  const allowed = await getAllowedPageKeys(user);
  if (allowed.includes(pageKey)) return;
  const first = pageCatalog.find((page) => allowed.includes(page.key));
  redirect(
    `${first?.href ?? "/dashboard/no-access"}?error=${encodeURIComponent("คุณไม่มีสิทธิ์เข้าถึงหน้านี้")}`,
  );
}
