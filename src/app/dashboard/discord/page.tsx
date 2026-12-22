import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notification } from "@/app/notification";
import { isWorkspaceUser } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { legacyWebhook } from "@/lib/discord";
import { getSupabaseAdmin } from "@/lib/supabase";
import { configureDiscord } from "./actions";
import styles from "./discord.module.css";

type Props = { searchParams: Promise<{ success?: string; error?: string }> };

export default async function DiscordSettings({ searchParams }: Props) {
  const user = await requireUser();
  if (!isWorkspaceUser(user.username)) notFound();
  const db = getSupabaseAdmin();
  const [projects, settings, messages] = await Promise.all([
    db.from("app_projects").select("id,name").order("name"),
    db.from("app_project_discord_webhooks").select("project_id,channel_id"),
    searchParams,
  ]);
  const channels = new Map(settings.data?.map(row => [row.project_id, row.channel_id]));
  return (
    <main className="shell">
      <Notification key={JSON.stringify(messages)} success={messages.success} error={messages.error} />
      <header className="page-head">
        <p className="eyebrow">PROJECT NOTIFICATIONS</p>
        <h1>แจ้งเตือน Discord</h1>
        <p className="subtitle">เลือกโปรเจกต์เพื่อตั้งช่องรับแจ้งเตือนเมื่อเพิ่มงาน แก้ไขงาน หรือปิดเคส</p>
      </header>
      <section className={styles.guide}>
        <strong>วิธีเชื่อมต่อช่อง</strong>
        <p>ใน Discord เปิดช่องที่ต้องการ แล้วเลือก Edit Channel → Integrations → Webhooks เลือกหรือสร้าง Webhook แล้วกด Copy Webhook URL</p>
        <p>วางลิงก์ในโปรเจกต์ด้านล่าง ระบบจะตรวจสอบกับ Discord ก่อนบันทึกโดยไม่ส่งข้อความทดสอบ</p>
        <Link href="/dashboard/projects">สร้างโปรเจกต์ใหม่ →</Link>
      </section>
      {projects.error || settings.error ? (
        <p role="alert" className="panel">
          {["PGRST205", "42P01"].includes(settings.error?.code ?? "")
            ? "ยังไม่ได้สร้างตารางตั้งค่าช่อง กรุณารัน 033_project_discord_webhooks.sql ใน Supabase แล้วโหลดหน้าใหม่"
            : "โหลดการตั้งค่าไม่สำเร็จ กรุณาลองใหม่"}
        </p>
      ) : (
        <section className={styles.list} aria-label="ช่องแจ้งเตือนรายโปรเจกต์">
          {!projects.data.length && <p>ยังไม่มีโปรเจกต์</p>}
          {projects.data.map(project => {
            const channel = channels.get(project.id);
            const legacy = Boolean(legacyWebhook(project.name));
            const action = configureDiscord.bind(null, project.id);
            return (
              <details key={project.id} id={`project-${project.id}`}>
                <summary>
                  <strong>{project.name}</strong>
                  <span className={channel || legacy ? styles.connected : styles.empty}>
                    {channel ? `Channel ID ${channel}` : legacy ? "ใช้ค่าเดิมจากเซิร์ฟเวอร์" : "ยังไม่ได้ตั้งค่า"}
                  </span>
                  <b>{channel || legacy ? "เปลี่ยนช่อง" : "เพิ่มช่อง"}</b>
                </summary>
                <form action={action}>
                  <input type="hidden" name="mode" value="save" />
                  <label>Discord Webhook URL สำหรับ {project.name}
                    <input type="password" autoComplete="off" name="webhook" required maxLength={350}
                      placeholder="https://discord.com/api/webhooks/…" />
                  </label>
                  <PendingButton className="button primary" pendingLabel="กำลังตรวจสอบ…">ตรวจสอบและบันทึก</PendingButton>
                </form>
                {channel && (
                  <form action={action}>
                    <input type="hidden" name="mode" value="remove" />
                    <label className={styles.confirm}>
                      <input type="checkbox" name="confirm" required />
                      {legacy ? "ยืนยันลบค่าที่บันทึกและกลับไปใช้ช่องเดิมจากเซิร์ฟเวอร์"
                        : "ยืนยันลบการเชื่อมต่อ จะเพิ่มงานไม่ได้จนกว่าจะตั้งช่องใหม่"}
                    </label>
                    <PendingButton className="button danger" pendingLabel="กำลังลบ…">ลบการเชื่อมต่อ</PendingButton>
                  </form>
                )}
              </details>
            );
          })}
        </section>
      )}
    </main>
  );
}
