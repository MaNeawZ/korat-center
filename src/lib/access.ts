export const WORKSPACE_USERNAME = "maneawz";
export const HR_ROLES = ["superadmin", "hr", "center_head"] as const;

export function isWorkspaceUser(username: string | null | undefined) {
  return username?.trim().toLowerCase() === WORKSPACE_USERNAME;
}

export function hasHrAccess(role: string) {
  return HR_ROLES.includes(role as (typeof HR_ROLES)[number]);
}

export function canAccessHr(role: string, username: string | undefined) {
  return isWorkspaceUser(username) || hasHrAccess(role);
}
