"use server";
import { compare, hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clearSession, createSession, requireUser } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { canManage, getUser, roles, type UserRole } from "@/lib/users";
import { isWorkspaceUser } from "@/lib/access";
import { getLandingPageHref } from "@/lib/page-access";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9._-]+$/),
  email: z.email().trim().toLowerCase().max(191),
  role: z.enum(roles),
  image: z.string().max(2_000_000),
  discordUserId: z.string().trim().regex(/^(?:[0-9]{17,20})?$/),
});
const url = (path: string, type: "success" | "error", message: string) =>
  `${path}?${type}=${encodeURIComponent(message)}`;

export async function login(formData: FormData) {
  const returnToPortfolio = formData.get("next") === "/portfolio";
  const username = String(formData.get("username") ?? "")
      .trim()
      .toLowerCase(),
    password = String(formData.get("password") ?? "");
  const { data, error } = await getSupabaseAdmin()
    .from("app_users")
    .select("id,name,username,email,password_hash,role,image_b64,session_version")
    .eq("username", username)
    .maybeSingle();
  if (error || !data || !(await compare(password, data.password_hash)))
    redirect(url("/", "error", "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง") + (returnToPortfolio ? "&next=/portfolio" : ""));
  const user = {
    id: data.id,
    name: data.name,
    username: data.username,
    email: data.email,
    role: data.role,
    image_b64: data.image_b64,
    session_version: data.session_version,
  };
  await createSession(user);
  if (returnToPortfolio) redirect("/portfolio");
  redirect(await getLandingPageHref(user));
}
export async function logout() {
  await clearSession();
  redirect("/");
}

export async function updateOwnProfile(formData: FormData) {
  const actor = await requireUser();
  const parsed = schema.pick({
    name: true,
    email: true,
    discordUserId: true,
    image: true,
  }).safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    discordUserId: formData.get("discord_user_id") ?? "",
    image: formData.get("image_b64") ?? "",
  });
  if (!parsed.success)
    redirect(url("/dashboard/settings", "error", "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบชื่อ อีเมล Discord User ID และขนาดรูปโปรไฟล์"));

  const { data, error } = await getSupabaseAdmin()
    .from("app_users")
    .update({
      name: parsed.data.name,
      email: parsed.data.email,
      discord_user_id: parsed.data.discordUserId || null,
      image_b64: parsed.data.image || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", actor.id)
    .select("id,name,username,email,role,image_b64,session_version")
    .maybeSingle();
  if (error || !data)
    redirect(url("/dashboard/settings", "error", error?.code === "23505"
      ? "อีเมลนี้มีผู้ใช้งานแล้ว"
      : "บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่"));

  await createSession(data);
  revalidatePath("/dashboard", "layout");
  redirect(url("/dashboard/settings", "success", "บันทึกข้อมูลบัญชีเรียบร้อยแล้ว"));
}

export async function createUser(formData: FormData) {
  const actor = await requireUser();
  if (
    !isWorkspaceUser(actor.username) &&
    actor.role !== "superadmin" &&
    actor.role !== "admin"
  )
    redirect(url("/dashboard", "error", "คุณไม่มีสิทธิ์เพิ่มผู้ใช้"));
  const parsed = schema.safeParse({
    name: formData.get("name"),
    username: formData.get("username"),
    email: formData.get("email"),
    role: formData.get("role"),
    discordUserId: formData.get("discord_user_id") ?? "",
    image: formData.get("image_b64") ?? "",
  });
  const password = String(formData.get("password") ?? "");
  if (!parsed.success || password.length < 8)
    redirect(
      url(
        "/dashboard",
        "error",
        "ข้อมูลไม่ถูกต้อง หรือรหัสผ่านสั้นกว่า 8 ตัวอักษร",
      ),
    );
  if (
    !isWorkspaceUser(actor.username) &&
    actor.role === "admin" &&
    !["admin", "normal"].includes(parsed.data.role)
  )
    redirect(url("/dashboard", "error", "Admin ไม่สามารถสร้าง Superadmin ได้"));
  const { error } = await getSupabaseAdmin()
    .from("app_users")
    .insert({
      name: parsed.data.name,
      username: parsed.data.username,
      email: parsed.data.email,
      role: parsed.data.role,
      password_hash: await hash(password, 12),
      image_b64: parsed.data.image || null,
      discord_user_id: parsed.data.discordUserId || null,
      updated_at: new Date().toISOString(),
    });
  if (error)
    redirect(
      url(
        "/dashboard",
        "error",
        error.code === "23505"
          ? "ชื่อผู้ใช้หรืออีเมลนี้มีอยู่แล้ว"
          : "เพิ่มผู้ใช้ไม่สำเร็จ",
      ),
    );
  revalidatePath("/dashboard");
  redirect(url("/dashboard", "success", "เพิ่มผู้ใช้เรียบร้อยแล้ว"));
}
export async function updateUser(id: number, formData: FormData) {
  const actor = await requireUser(),
    target = await getUser(id);
  if (!target || !canManage(actor, target))
    redirect(url("/dashboard", "error", "คุณไม่มีสิทธิ์แก้ไขผู้ใช้นี้"));
  const requestedRole = (formData.get("role") ?? target.role) as UserRole;
  const parsed = schema.safeParse({
    name: formData.get("name"),
    username: formData.get("username"),
    email: formData.get("email"),
    role: requestedRole,
    discordUserId: formData.get("discord_user_id") ?? target.discord_user_id ?? "",
    image: formData.get("image_b64") ?? "",
  });
  const password = String(formData.get("password") ?? "");
  if (!parsed.success || (password && password.length < 8))
    redirect(url(`/dashboard/users/${id}/edit`, "error", "ข้อมูลไม่ถูกต้อง"));
  if (
    !isWorkspaceUser(actor.username) &&
    actor.role !== "superadmin" &&
    actor.role !== "admin"
  )
    parsed.data.role = target.role;
  if (
    !isWorkspaceUser(actor.username) &&
    actor.role === "admin" &&
    !["admin", "normal"].includes(parsed.data.role)
  )
    redirect(
      url(
        `/dashboard/users/${id}/edit`,
        "error",
        "Admin ไม่สามารถกำหนดสิทธิ์ Superadmin ได้",
      ),
    );
  const updates: Record<string, string | null> = {
    name: parsed.data.name,
    username: parsed.data.username,
    email: parsed.data.email,
    role: parsed.data.role,
    image_b64: parsed.data.image || null,
    discord_user_id: parsed.data.discordUserId || null,
    updated_at: new Date().toISOString(),
  };
  if (password) updates.password_hash = await hash(password, 12);
  const { error } = await getSupabaseAdmin()
    .from("app_users")
    .update(updates)
    .eq("id", id);
  if (error)
    redirect(url(`/dashboard/users/${id}/edit`, "error", "บันทึกไม่สำเร็จ"));
  if (actor.id === id)
    await createSession({
      ...actor,
      name: parsed.data.name,
      username: parsed.data.username,
      email: parsed.data.email,
      role: parsed.data.role,
      image_b64: parsed.data.image || null,
    });
  revalidatePath("/dashboard");
  redirect(url("/dashboard", "success", "บันทึกข้อมูลเรียบร้อยแล้ว"));
}
export async function deleteUser(id: number) {
  const actor = await requireUser(),
    target = await getUser(id);
  if (!target || !canManage(actor, target) || actor.id === id)
    redirect(url("/dashboard", "error", "ไม่สามารถลบผู้ใช้นี้ได้"));
  const { error } = await getSupabaseAdmin()
    .from("app_users")
    .delete()
    .eq("id", id);
  if (error) redirect(url("/dashboard", "error", "ลบไม่สำเร็จ"));
  revalidatePath("/dashboard");
  redirect(url("/dashboard", "success", "ลบผู้ใช้เรียบร้อยแล้ว"));
}
