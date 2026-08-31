"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canAccessHr } from "@/lib/access";
import { importLeaveRecords, prepareLeaveRecords } from "@/lib/leave-records";

const path = "/dashboard/leave-records/import";
const go = (type: "success" | "error", message: string) =>
  `${path}?${type}=${encodeURIComponent(message)}`;

export async function uploadLeaveRecords(formData: FormData) {
  const actor = await requireUser();
  if (!canAccessHr(actor.role, actor.username))
    redirect(go("error", "คุณไม่มีสิทธิ์นำเข้าข้อมูลการลา"));

  const file = formData.get("csv_file");
  if (!(file instanceof File) || file.size === 0)
    redirect(go("error", "กรุณาเลือกไฟล์ CSV"));
  if (!file.name.toLowerCase().endsWith(".csv"))
    redirect(go("error", "รองรับเฉพาะไฟล์ .csv เท่านั้น"));
  if (file.size > 5_000_000)
    redirect(go("error", "ไฟล์ต้องมีขนาดไม่เกิน 5 MB"));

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
          : "นำเข้าข้อมูลไม่สำเร็จ กรุณาตรวจสอบ Migration และรูปแบบ CSV";
    redirect(go("error", message));
  }
  const existing = prepared.records.length - inserted;
  revalidatePath(path);
  redirect(
    go(
      "success",
      `นำเข้าสำเร็จ ${inserted} รายการ · ข้ามข้อมูลเดิม ${existing} รายการ · ซ้ำในไฟล์ ${prepared.duplicatesInFile} รายการ · ไม่ถูกต้อง ${prepared.invalid} รายการ`,
    ),
  );
}
