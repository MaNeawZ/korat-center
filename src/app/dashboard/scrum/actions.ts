"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { hasPageAccess } from "@/lib/page-access";
import { getSupabaseAdmin } from "@/lib/supabase";
import { canAccessScrumProject } from "@/lib/scrum-data";
import { canLeadScrum, scrumSchema, type ScrumSaveResult } from "@/lib/scrum";

const identitySchema = z.object({ id: z.uuid(), revision: z.uuid().nullable() });

export async function saveScrumRecord(identity: unknown, input: unknown): Promise<ScrumSaveResult> {
  const actor = await requireUser();
  if (!(await hasPageAccess(actor, "scrum"))) return { success: false, message: "คุณไม่มีสิทธิ์บันทึก Scrum" };
  const key = identitySchema.safeParse(identity);
  const parsed = scrumSchema.safeParse(input);
  if (!key.success) return { success: false, message: "รหัสรายการไม่ถูกต้อง กรุณาเปิดฟอร์มใหม่" };
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? "กรุณาตรวจสอบข้อมูล" };
  const value = parsed.data;
  if (value.user_id !== actor.id && !canLeadScrum(actor))
    return { success: false, message: "คุณสามารถบันทึก Scrum ของตัวเองเท่านั้น" };
  try {
    if (!(await canAccessScrumProject(actor, value.project_id)))
      return { success: false, message: "คุณไม่มีสิทธิ์เข้าถึงโปรเจกต์นี้" };
    const db = getSupabaseAdmin();
    const { data: member, error: memberError } = await db.from("app_project_members")
      .select("user_id,app_users(name)").eq("project_id", value.project_id).eq("user_id", value.user_id).maybeSingle();
    if (memberError || !member) return { success: false, message: "สมาชิกไม่ได้อยู่ในโปรเจกต์นี้แล้ว กรุณาตรวจสอบรายชื่อ" };
    const memberUser = Array.isArray(member.app_users) ? member.app_users[0] : member.app_users;
    const payload = {
      completed: value.completed, planned: value.planned, blockers: value.blockers,
      discussion_note: value.discussion_note, revision: randomUUID(),
      updated_by: actor.id, updated_at: new Date().toISOString(),
    };
    const result = key.data.revision
      ? await db.from("app_project_scrums").update(payload).eq("id", key.data.id).eq("revision", key.data.revision)
        .eq("project_id", value.project_id).eq("user_id", value.user_id).eq("scrum_date", value.scrum_date)
        .select("id").maybeSingle()
      : await db.from("app_project_scrums").insert({ ...payload,
        id: key.data.id, project_id: value.project_id, user_id: value.user_id, scrum_date: value.scrum_date,
        member_name: memberUser?.name ?? `#${value.user_id}`, created_by: actor.id,
      }).select("id").single();
    if (result.error) return { success: false, message: result.error.code === "23505"
      ? "สมาชิกคนนี้มีบันทึกในวันที่เลือกแล้ว กรุณาเปิดบันทึกเดิมเพื่อแก้ไข"
      : "บันทึกไม่สำเร็จ ข้อมูลในฟอร์มยังอยู่ กรุณาลองอีกครั้ง" };
    if (!result.data) return { success: false, message: "บันทึกถูกแก้ไขหรือไม่ตรงกับสมาชิกและวันที่ กรุณาคัดลอกข้อมูลไว้แล้วเปิดฟอร์มใหม่" };
  } catch { return { success: false, message: "เชื่อมต่อไม่สำเร็จ ข้อมูลในฟอร์มยังอยู่ กรุณาลองอีกครั้ง" }; }
  revalidatePath("/dashboard/scrum");
  return { success: true, message: "บันทึก Scrum เรียบร้อยแล้ว" };
}
