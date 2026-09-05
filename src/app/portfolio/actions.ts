"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { canEditPortfolio } from "@/lib/portfolio";
import { getSupabaseAdmin } from "@/lib/supabase";

const link = z.string().trim().max(2000).refine((value) => {
  if (!value) return true;
  try { return ["https:", "http:"].includes(new URL(value).protocol); }
  catch { return false; }
}, "ลิงก์ต้องขึ้นต้นด้วย https:// หรือ http://");
const schema = z.object({
  title: z.string().trim().min(1, "กรุณาระบุชื่อโปรเจกต์").max(120),
  description: z.string().trim().min(1, "กรุณาระบุรายละเอียด").max(5000),
  technologies: z.string().trim().max(300),
  demo_url: link,
  source_url: link,
});
export type SaveState = { error?: string; success?: string };

export async function saveProject(id: number | null, _state: SaveState, form: FormData): Promise<SaveState> {
  if (!(await canEditPortfolio())) return { error: "กรุณาเข้าสู่ระบบด้วยบัญชีเจ้าของผลงาน" };
  if (id !== null && (!Number.isSafeInteger(id) || id <= 0)) return { error: "โปรเจกต์ไม่ถูกต้อง" };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const db = getSupabaseAdmin().from("app_portfolio_projects");
  const values = { ...parsed.data, updated_at: new Date().toISOString() };
  const query = id === null ? db.insert(values) : db.update(values).eq("id", id);
  const { data, error } = await query.select("id").maybeSingle();
  if (error || !data) return { error: "บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง" };
  revalidatePath("/portfolio");
  revalidatePath("/dashboard/portfolio");
  return { success: id === null ? "เพิ่มโปรเจกต์แล้ว" : "บันทึกการแก้ไขแล้ว" };
}
