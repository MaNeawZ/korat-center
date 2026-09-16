"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { canAccessHr } from "@/lib/access";
import { hasPageAccess } from "@/lib/page-access";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { SeatingResult } from "@/lib/seating";

const base = z.object({
  zone: z.enum(["A", "B", "C"]),
  revision: z.uuid().nullable(),
});
const seatSchema = base
  .extend({
    number: z.number().int().min(1).max(200),
    name: z.string().trim().max(200),
    employeeId: z.string().trim().min(1).max(100).nullable(),
    note: z.string().trim().max(500),
    clear: z.boolean(),
  })
  .refine((v) => v.clear || v.name.length > 0 || v.employeeId !== null);
const zoneSchema = base.extend({
  revision: z.uuid(),
  name: z.string().trim().min(1).max(60),
  count: z.number().int().min(1).max(200),
});

async function canEditSeating() {
  const actor = await requireUser();
  return (
    canAccessHr(actor.role, actor.username) &&
    (await hasPageAccess(actor, "seating"))
  );
}

async function mutate(
  name: string,
  params: Record<string, unknown>,
): Promise<SeatingResult> {
  try {
    const { data, error } = await getSupabaseAdmin().rpc(name, params);
    if (error)
      return { success: false, message: "บันทึกไม่สำเร็จ กรุณาลองใหม่" };
    const messages: Record<string, string> = {
      conflict: "ข้อมูลถูกแก้ไขแล้ว กรุณาปิดแผงแล้วเลือกใหม่อีกครั้ง",
      invalid_seat: "ไม่พบที่นั่งนี้ กรุณาเลือกที่นั่งใหม่",
      invalid_employee: "พนักงานนี้ไม่ได้อยู่ในรายชื่อพนักงานปัจจุบันแล้ว",
      employee_assigned:
        "พนักงานนี้มีที่นั่งอยู่แล้ว กรุณาคืนที่นั่งเดิมก่อนย้าย",
      occupied:
        "ลดจำนวนไม่ได้ เพราะที่นั่งท้ายโซนยังมีคนอยู่ กรุณาย้ายหรือคืนที่นั่งก่อน",
      invalid: "กรุณาตรวจสอบข้อมูลที่กรอก",
    };
    revalidatePath("/dashboard/seating");
    return data === "ok"
      ? { success: true, message: "บันทึกเรียบร้อยแล้ว" }
      : {
          success: false,
          message: messages[String(data)] ?? "บันทึกไม่สำเร็จ กรุณาลองใหม่",
        };
  } catch {
    return { success: false, message: "เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่" };
  }
}

export async function saveSeat(input: unknown): Promise<SeatingResult> {
  if (!(await canEditSeating()))
    return { success: false, message: "คุณไม่มีสิทธิ์แก้ไขผังที่นั่ง" };
  const parsed = seatSchema.safeParse(input);
  if (!parsed.success)
    return {
      success: false,
      message: "กรุณาระบุชื่อหรือเลือกพนักงาน และกรอกข้อมูลให้ถูกต้อง",
    };
  const v = parsed.data;
  return mutate("save_seat_assignment", {
    p_zone: v.zone,
    p_number: v.number,
    p_name: v.name,
    p_employee: v.employeeId,
    p_note: v.note,
    p_revision: v.revision,
    p_clear: v.clear,
  });
}

export async function saveZone(input: unknown): Promise<SeatingResult> {
  if (!(await canEditSeating()))
    return { success: false, message: "คุณไม่มีสิทธิ์แก้ไขผังที่นั่ง" };
  const parsed = zoneSchema.safeParse(input);
  if (!parsed.success)
    return { success: false, message: "กรุณาระบุชื่อโซนและจำนวนที่นั่ง 1–200" };
  const v = parsed.data;
  return mutate("save_seating_zone", {
    p_zone: v.zone,
    p_name: v.name,
    p_count: v.count,
    p_revision: v.revision,
  });
}
