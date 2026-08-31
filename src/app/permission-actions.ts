"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isWorkspaceUser } from "@/lib/access";
import { pageKeys } from "@/lib/page-catalog";
import { getSupabaseAdmin } from "@/lib/supabase";
import { roles } from "@/lib/users";

const path = "/dashboard/permissions";
const go = (type: "success" | "error", message: string) =>
  `${path}?${type}=${encodeURIComponent(message)}`;

export async function savePagePermissions(formData: FormData) {
  const actor = await requireUser();
  if (!isWorkspaceUser(actor.username))
    redirect(go("error", "เฉพาะเจ้าของระบบเท่านั้นที่กำหนดสิทธิ์ได้"));
  const db = getSupabaseAdmin();
  const roleRows = roles.flatMap((role) =>
    pageKeys.map((pageKey) => ({
      role,
      page_key: pageKey,
      can_view: formData.get(`role:${role}:${pageKey}`) === "on",
      updated_at: new Date().toISOString(),
    })),
  );
  const { error: roleError } = await db
    .from("app_role_page_permissions")
    .upsert(roleRows, { onConflict: "role,page_key" });
  if (roleError) redirect(go("error", "บันทึกสิทธิ์ Role ไม่สำเร็จ"));

  const { data: users, error: usersError } = await db
    .from("app_users")
    .select("id");
  if (usersError) redirect(go("error", "อ่านข้อมูลผู้ใช้ไม่สำเร็จ"));
  const overrides: {
    user_id: number;
    page_key: string;
    can_view: boolean;
    updated_at: string;
  }[] = [];
  for (const user of users ?? []) {
    for (const pageKey of pageKeys) {
      const value = String(
        formData.get(`user:${user.id}:${pageKey}`) ?? "inherit",
      );
      if (value === "allow" || value === "deny")
        overrides.push({
          user_id: user.id,
          page_key: pageKey,
          can_view: value === "allow",
          updated_at: new Date().toISOString(),
        });
    }
  }
  const { error: deleteError } = await db
    .from("app_user_page_permissions")
    .delete()
    .gte("user_id", 0);
  if (deleteError) redirect(go("error", "ล้างสิทธิ์รายบุคคลไม่สำเร็จ"));
  if (overrides.length) {
    const { error } = await db
      .from("app_user_page_permissions")
      .insert(overrides);
    if (error) redirect(go("error", "บันทึกสิทธิ์รายบุคคลไม่สำเร็จ"));
  }
  revalidatePath("/dashboard", "layout");
  redirect(go("success", "บันทึกสิทธิ์การมองเห็นเรียบร้อยแล้ว"));
}
