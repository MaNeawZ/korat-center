"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { canAccessHr } from "@/lib/access";
import { importLeaveRecords, prepareLeaveRecords } from "@/lib/leave-records";

const path = "/dashboard/leave-records/import";
export type ImportResult = { error: string } | {
  inserted: number; existing: number; duplicates: number; invalid: number;
};

export async function uploadLeaveRecords(formData: FormData): Promise<ImportResult> {
  const actor = await requireUser();
  if (!canAccessHr(actor.role, actor.username))
    return { error: "คุณไม่มีสิทธิ์นำเข้าข้อมูลการลา" };

  const file = formData.get("csv_file");
  if (!(file instanceof File) || file.size === 0)
    return { error: "กรุณาเลือกไฟล์ CSV" };
  if (!file.name.toLowerCase().endsWith(".csv"))
    return { error: "รองรับเฉพาะไฟล์ .csv เท่านั้น" };
  if (file.size > 5_000_000)
    return { error: "ไฟล์ต้องมีขนาดไม่เกิน 5 MB" };

  let prepared: ReturnType<typeof prepareLeaveRecords>;
  let inserted: number;
  try {
    prepared = prepareLeaveRecords(await file.text(), actor.id);
    if (!prepared.records.length) throw new Error("NO_VALID_ROWS");
    inserted = await importLeaveRecords(prepared.records);
  } catch (error) {
    const message =
      error instanceof Error && error.message === "NO_VALID_ROWS"
        ? "ไม่พบแถวข้อมูลที่ถูกต้องในไฟล์ CSV"
        : error instanceof Error && error.message.startsWith("CSV ไม่มีคอลัมน์")
          ? error.message
          : "นำเข้าข้อมูลไม่ครบ กรุณาลองอีกครั้ง ระบบจะข้ามรายการที่บันทึกแล้ว";
    return { error: message };
  }
  const existing = prepared.records.length - inserted;
  revalidatePath(path);
  return { inserted, existing, duplicates: prepared.duplicatesInFile, invalid: prepared.invalid };
}
