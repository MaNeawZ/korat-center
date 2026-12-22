"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { isWorkspaceUser } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { validWebhook } from "@/lib/discord";
import { getSupabaseAdmin } from "@/lib/supabase";

const path = "/dashboard/discord";
function fail(message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

async function checkChannel(url: string) {
  try {
    const response = await fetch(url, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const webhook = await response.json();
    if (webhook.type === 1 && typeof webhook.channel_id === "string" &&
        /^\d{17,20}$/.test(webhook.channel_id)) return webhook.channel_id as string;
  } catch {
    // Keep the webhook token out of error messages and logs.
  }
  return null;
}

export async function configureDiscord(projectId: number, form: FormData) {
  const actor = await requireUser();
  if (!isWorkspaceUser(actor.username)) notFound();
  if (!Number.isSafeInteger(projectId) || projectId <= 0) fail("ไม่พบโปรเจกต์");
  const db = getSupabaseAdmin();
  const { data: project } = await db.from("app_projects").select("id").eq("id", projectId).maybeSingle();
  if (!project) fail("ไม่พบโปรเจกต์");
  const settings = db.from("app_project_discord_webhooks");
  const mode = form.get("mode");
  let message: string;
  if (mode === "remove") {
    if (form.get("confirm") !== "on") fail("กรุณายืนยันการลบ");
    const { error } = await settings.delete().eq("project_id", projectId);
    if (error) fail("ลบการตั้งค่าไม่สำเร็จ");
    message = "ลบการตั้งค่าช่องของโปรเจกต์แล้ว";
  } else {
    const url = String(form.get("webhook") ?? "").trim();
    if (mode !== "save" || !validWebhook(url)) fail("กรุณาวาง Webhook URL ที่คัดลอกจาก Discord");
    const channel = await checkChannel(url);
    if (!channel) fail("ตรวจสอบ Webhook ไม่สำเร็จ กรุณาตรวจลิงก์แล้วลองใหม่");
    const { error } = await settings.upsert({
      project_id: projectId, webhook_url: url, channel_id: channel,
    });
    if (error) fail("บันทึกช่องแจ้งเตือนไม่สำเร็จ");
    message = "บันทึกช่องแจ้งเตือน Discord แล้ว";
  }
  revalidatePath(path);
  redirect(`${path}?success=${encodeURIComponent(message)}#project-${projectId}`);
}
