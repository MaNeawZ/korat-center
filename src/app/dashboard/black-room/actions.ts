"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { hasPageAccess } from "@/lib/page-access";
import { getSupabaseAdmin } from "@/lib/supabase";
import { blackRoomSchema, type BlackRoomSaveResult } from "@/lib/black-room";

const identitySchema = z.object({ id: z.uuid(), revision: z.uuid().nullable() });

export async function saveBlackRoomRecord(identity: unknown, input: unknown): Promise<BlackRoomSaveResult> {
  const actor = await requireUser();
  if (!(await hasPageAccess(actor, "black_room")))
    return { success: false, message: "คุณไม่มีสิทธิ์บันทึกข้อมูลห้องดำ" };
  const key = identitySchema.safeParse(identity);
  const parsed = blackRoomSchema.safeParse(input);
  if (!key.success) return { success: false, message: "รหัสบันทึกไม่ถูกต้อง กรุณาเปิดรายการใหม่" };
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? "กรุณาตรวจสอบข้อมูล" };
  const value = parsed.data;
  try {
    const db = getSupabaseAdmin();
    // Preserve the original employee snapshot unless the selected employee changes.
    let snapshot;
    if (key.data.revision) {
      const { data: previous, error } = await db.from("app_black_room_records")
        .select("employee_id,employee_code,employee_name,employee_position")
        .eq("id", key.data.id).eq("revision", key.data.revision).maybeSingle();
      if (error) return { success: false, message: "อ่านบันทึกเดิมไม่สำเร็จ กรุณาลองอีกครั้ง" };
      if (!previous) return { success: false, message: "รายการถูกแก้ไขแล้ว กรุณาคัดลอกข้อมูลที่กรอกไว้และเปิดรายการใหม่" };
      if (previous.employee_id === value.employee_id || (!previous.employee_id && previous.employee_code === value.employee_id)) {
        snapshot = previous;
      }
    }
    if (!snapshot) {
      const { data: employee, error } = await db.from("app_employees")
        .select("id,first_name,last_name,position_name").eq("id", value.employee_id).maybeSingle();
      if (error || !employee) return { success: false, message: "ไม่พบพนักงานที่เลือก กรุณาตรวจสอบข้อมูล" };
      snapshot = { employee_id: employee.id, employee_code: employee.id,
        employee_name: `${employee.first_name} ${employee.last_name}`, employee_position: employee.position_name };
    }
    const payload = { ...value, ...snapshot, follow_up_date: value.follow_up_date || null,
      revision: randomUUID(), updated_by: actor.id, updated_at: new Date().toISOString() };
    const result = key.data.revision
      ? await db.from("app_black_room_records").update(payload).eq("id", key.data.id)
        .eq("revision", key.data.revision).select("id").maybeSingle()
      : await db.from("app_black_room_records").insert({ ...payload, id: key.data.id, created_by: actor.id })
        .select("id").single();
    if (result.error) return { success: false, message: "บันทึกไม่สำเร็จ ข้อมูลในฟอร์มยังอยู่ กรุณาลองอีกครั้ง" };
    if (!result.data) return { success: false, message: "รายการถูกแก้ไขแล้ว กรุณาคัดลอกข้อมูลที่กรอกไว้และเปิดรายการใหม่" };
  } catch {
    return { success: false, message: "เชื่อมต่อไม่สำเร็จ ข้อมูลในฟอร์มยังอยู่ กรุณาลองอีกครั้ง" };
  }
  revalidatePath("/dashboard/black-room");
  return { success: true, message: key.data.revision ? "แก้ไขบันทึกเรียบร้อยแล้ว" : "เพิ่มบันทึกเรียบร้อยแล้ว" };
}
