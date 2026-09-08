"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { canEditPortfolio } from "@/lib/portfolio";
import { getSupabaseAdmin } from "@/lib/supabase";

function refreshPortfolio() {
  revalidatePath("/portfolio");
  revalidatePath("/dashboard/portfolio");
}

export async function uploadPortfolioImage(projectId: number, form: FormData) {
  if (!(await canEditPortfolio())) return { error: "คุณไม่มีสิทธิ์จัดการรูปภาพ" };
  if (!Number.isSafeInteger(projectId) || projectId <= 0) return { error: "โปรเจกต์ไม่ถูกต้อง" };
  const file = form.get("file");
  if (!(file instanceof File) || !file.size || file.size > 3 * 1024 * 1024)
    return { error: "แต่ละรูปต้องมีขนาดไม่เกิน 3 MB" };
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "png"
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? "jpeg"
    : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" ? "webp" : null;
  if (!kind || file.type !== `image/${kind}`) return { error: "รองรับเฉพาะไฟล์ JPG, PNG และ WebP" };
  const db = getSupabaseAdmin();
  const { data: project, error: projectError } = await db.from("app_portfolio_projects").select("id").eq("id", projectId).maybeSingle();
  if (projectError || !project) return { error: "ไม่พบโปรเจกต์" };
  const path = `${projectId}/${randomUUID()}.${kind}`;
  const bucket = db.storage.from("portfolio-images");
  const { error: uploadError } = await bucket.upload(path, bytes, { contentType: `image/${kind}`, upsert: false });
  if (uploadError) return { error: "อัปโหลดไม่สำเร็จ กรุณาลองอีกครั้ง" };
  const { error } = await db.from("app_portfolio_images").insert({ project_id: projectId, storage_path: path });
  if (error) {
    await bucket.remove([path]);
    return { error: "บันทึกรูปไม่สำเร็จ กรุณาลองอีกครั้ง" };
  }
  refreshPortfolio();
  return { success: true };
}

export async function removePortfolioImage(id: string) {
  if (!(await canEditPortfolio())) return { error: "คุณไม่มีสิทธิ์จัดการรูปภาพ" };
  const db = getSupabaseAdmin();
  const { data: image, error } = await db.from("app_portfolio_images").select("storage_path").eq("id", id).maybeSingle();
  if (error || !image) return { error: "ไม่พบรูปภาพ" };
  const { error: deleteError } = await db.from("app_portfolio_images").delete().eq("id", id);
  if (deleteError) return { error: "นำรูปออกไม่สำเร็จ" };
  const { error: storageError } = await db.storage.from("portfolio-images").remove([image.storage_path]);
  refreshPortfolio();
  if (storageError) return { error: "นำรูปออกจากผลงานแล้ว แต่ล้างไฟล์ใน Storage ไม่สำเร็จ" };
  return { success: true };
}

export async function setPortfolioImageBlur(id: string, level: number) {
  if (!(await canEditPortfolio())) return { error: "คุณไม่มีสิทธิ์จัดการรูปภาพ" };
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || !Number.isInteger(level) || level < 0 || level > 40)
    return { error: "ข้อมูลรูปภาพไม่ถูกต้อง" };
  const { data, error } = await getSupabaseAdmin().from("app_portfolio_images")
    .update({ is_blurred: level > 0, blur_level: level }).eq("id", id).select("id").maybeSingle();
  if (error || !data) return { error: "บันทึกการเบลอไม่สำเร็จ กรุณาลองอีกครั้ง" };
  refreshPortfolio();
  return { success: true };
}
