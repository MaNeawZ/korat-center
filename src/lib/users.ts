import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isWorkspaceUser } from "@/lib/access";

export const roles = [
  "superadmin",
  "admin",
  "hr",
  "center_head",
  "normal",
] as const;
export type UserRole = (typeof roles)[number];
export type AppUser = {
  id: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  image_b64: string | null;
  discord_user_id: string | null;
  session_version: number;
  created_at: string;
  updated_at: string;
};
export type AuthUser = Pick<
  AppUser,
  "id" | "name" | "username" | "email" | "role" | "session_version"
>;
export async function getSessionUser(id: number): Promise<AuthUser | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("app_users")
    .select("id,name,username,email,role,session_version")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as AuthUser | null;
}

export async function getUserAvatar(id: number) {
  const { data } = await getSupabaseAdmin()
    .from("app_users")
    .select("image_b64")
    .eq("id", id)
    .maybeSingle();
  return data?.image_b64 as string | null | undefined;
}
const publicColumns =
  "id,name,username,email,role,image_b64,discord_user_id,session_version,created_at,updated_at";

export async function getUserOptions() {
  const { data, error } = await getSupabaseAdmin()
    .from("app_users")
    .select("id,name,username,role")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Pick<AppUser, "id" | "name" | "username" | "role">[];
}

export async function getUserPage(from: number, to: number, onlyUserId?: number) {
  const query = getSupabaseAdmin()
    .from("app_users")
    .select("id,name,username,email,role,image_b64", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (onlyUserId !== undefined) query.eq("id", onlyUserId);
  const { data, error, count } = await query;
  if (error) throw error;
  return { users: data ?? [], count: count ?? 0 };
}

export async function getUsers(): Promise<AppUser[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("app_users")
    .select(publicColumns)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as AppUser[];
}
export async function getUser(id: number): Promise<AppUser | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("app_users")
    .select(publicColumns)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as AppUser | null;
}
export function canManage(
  actor: AuthUser,
  target: Pick<AppUser, "id" | "role">,
) {
  if (isWorkspaceUser(actor.username)) return true;
  if (actor.role === "superadmin") return true;
  if (actor.role === "admin")
    return target.role === "admin" || target.role === "normal";
  return false;
}
