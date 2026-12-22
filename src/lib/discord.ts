import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";

type DiscordTaskPayload = {
  projectId: number;
  projectName: string;
  caseCode: string;
  workType: string;
  priority: string;
  status: string;
  previousStatus?: string;
  assignees: { name: string; discordUserId?: string | null }[];
  note: string;
  startDate: string;
  dueDate: string;
  submittedBy: string;
  files: File[];
};

const webhookEnvByProject: Record<string, string> = {
  chapanakij: "DISCORD_WEBHOOK_CHAPANAKIJ",
  watmangkorn: "DISCORD_WEBHOOK_WATMANGKORN",
  watmongkorn: "DISCORD_WEBHOOK_WATMANGKORN",
  social: "DISCORD_WEBHOOK_SOCIAL",
  "social listening": "DISCORD_WEBHOOK_SOCIAL",
};

const statusStyles: Record<string, { label: string; color: number }> = {
  todo: { label: "⚪ รอดำเนินการ", color: 0x64748b },
  in_progress: { label: "🔵 กำลังดำเนินการ", color: 0x3b82f6 },
  blocked: { label: "🟠 ติดปัญหา", color: 0xf59e0b },
  done: { label: "🟢 เสร็จเรียบร้อย", color: 0x22c55e },
};
const priorityLabels: Record<string, string> = {
  low: "🌱 ต่ำ",
  medium: "🔸 ปานกลาง",
  high: "🔶 สูง",
  urgent: "🚨 ด่วนที่สุด",
};
const workTypeLabels: Record<string, string> = {
  feature: "✨ เพิ่มฟีเจอร์",
  fix_code: "🛠️ แก้ไขโค้ด",
  edit_data: "📝 แก้ไขข้อมูล",
  optimize: "⚡ ปรับประสิทธิภาพ",
  etc: "📌 อื่น ๆ",
  defect: "🐞 แก้ไขข้อบกพร่อง",
};

function displayDate(value: string) {
  if (!value) return "ยังไม่ระบุ";
  const date = new Date(`${value}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return value.slice(0, 100);
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(date);
}

function displayText(value: string) {
  return value.trim().slice(0, 200).replace(/([\\`*_~|>\[\]])/g, "\\$1") || "ยังไม่ระบุ";
}

export function legacyWebhook(projectName: string) {
  const key = projectName.trim().toLowerCase().replace(/\s+/g, " ").replace(/^project\s+/, "");
  const envName = Object.hasOwn(webhookEnvByProject, key)
    ? webhookEnvByProject[key]
    : undefined;
  return envName ? process.env[envName]?.trim() : undefined;
}

export function validWebhook(value: string) {
  return /^https:\/\/discord\.com\/api\/webhooks\/\d{17,20}\/[A-Za-z0-9_-]{1,256}$/.test(value);
}

async function getWebhookUrl(projectId: number, projectName: string) {
  const { data, error } = await getSupabaseAdmin()
    .from("app_project_discord_webhooks").select("webhook_url").eq("project_id", projectId).maybeSingle();
  if (error && !["PGRST205", "42P01"].includes(error.code))
    throw new Error("DISCORD_SETTINGS_UNAVAILABLE");
  if (data && !validWebhook(data.webhook_url)) throw new Error("DISCORD_WEBHOOK_INVALID");
  const value = data?.webhook_url ?? legacyWebhook(projectName);
  if (!value) throw new Error("DISCORD_WEBHOOK_NOT_CONFIGURED");

  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.hostname !== "discord.com" ||
    !url.pathname.startsWith("/api/webhooks/")
  )
    throw new Error("DISCORD_WEBHOOK_INVALID");
  url.searchParams.set("wait", "true");
  return url;
}

export async function sendProjectTaskToDiscord(payload: DiscordTaskPayload) {
  const webhookUrl = await getWebhookUrl(payload.projectId, payload.projectName);
  const status = statusStyles[payload.status] ?? statusStyles.todo;
  const statusChanged = Boolean(
    payload.previousStatus && payload.previousStatus !== payload.status,
  );
  const previousStatus = payload.previousStatus
    ? statusStyles[payload.previousStatus]?.label ?? displayText(payload.previousStatus)
    : "";
  const note = payload.note.trim();
  const assignees = payload.assignees.map((assignee) => {
    const id = assignee.discordUserId?.trim();
    return {
      name: displayText(assignee.name),
      mentionId: id && /^[0-9]{17,20}$/.test(id) ? id : undefined,
    };
  });
  const mentionIds = [...new Set(assignees.flatMap((assignee) => assignee.mentionId ? [assignee.mentionId] : []))];
  const firstMentionIds = mentionIds.slice(0, 50);
  const assignee = assignees.map(({ name, mentionId }) => mentionId ? `<@${mentionId}> · ${name}` : name).join("\n") || "รอผู้รับผิดชอบ";
  const body = new FormData();
  body.set(
    "payload_json",
    JSON.stringify({
      username: "งานมาละโว้ย",
      content: firstMentionIds.length ? `👤 ผู้รับผิดชอบ: ${firstMentionIds.map((id) => `<@${id}>`).join(" ")}` : undefined,
      allowed_mentions: { parse: [], users: firstMentionIds },
      embeds: [
        {
          author: { name: `📂 ${payload.projectName.trim()}`.slice(0, 256) },
          title: `${statusChanged ? "🔄 อัปเดตสถานะ" : "📋 รายละเอียดงาน"} • ${payload.caseCode}`.slice(0, 256),
          description: statusChanged
            ? `${previousStatus}  →  **${status.label}**`
            : `**${status.label}**`,
          color: status.color,
          fields: [
            { name: "👤 ผู้รับผิดชอบ", value: assignee.length > 1024 ? `${assignee.slice(0, 1020)}…` : assignee, inline: true },
            { name: "ประเภทงาน", value: workTypeLabels[payload.workType] ?? displayText(payload.workType), inline: true },
            { name: "ความสำคัญ", value: priorityLabels[payload.priority] ?? displayText(payload.priority), inline: true },
            { name: "🗓️ วันเริ่ม", value: displayDate(payload.startDate), inline: true },
            { name: "⏰ กำหนดส่ง", value: displayDate(payload.dueDate), inline: true },
            { name: "✍️ บันทึกโดย", value: displayText(payload.submittedBy), inline: true },
            {
              name: "📝 รายละเอียด / หมายเหตุ",
              value: note.length > 950 ? `${note.slice(0, 950)}\n… (ตัดข้อความบางส่วน ดูฉบับเต็มในระบบ)` : note || "ไม่ได้ระบุรายละเอียด",
              inline: false,
            },
            ...(payload.files.length
              ? [{ name: "📎 ไฟล์แนบ", value: `${payload.files.length} ไฟล์ • ดูไฟล์ที่แนบมากับข้อความนี้`, inline: false }]
              : []),
          ],
          footer: { text: "TeamSpace • ติดตามงานในโปรเจกต์" },
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  );
  payload.files.forEach((file, index) => body.append(`files[${index}]`, file));

  const response = await fetch(webhookUrl, {
    redirect: "error",
    method: "POST",
    body,
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`DISCORD_${response.status}`);
  const message = (await response.json()) as {
    id: string;
    channel_id: string;
    guild_id?: string;
  };
  let guildId = message.guild_id;
  if (!guildId) {
    const metadataUrl = new URL(webhookUrl);
    metadataUrl.search = "";
    const metadataResponse = await fetch(metadataUrl, { cache: "no-store", redirect: "error" });
    if (metadataResponse.ok) {
      const metadata = (await metadataResponse.json()) as { guild_id?: string };
      guildId = metadata.guild_id;
    }
  }
  if (!message.id || !message.channel_id || !guildId)
    throw new Error("DISCORD_MESSAGE_INVALID");
  const messageUrl = `https://discord.com/channels/${guildId}/${message.channel_id}/${message.id}`;
  // Keep each message within Discord's content and allowed-mentions limits.
  for (let offset = 50; offset < mentionIds.length; offset += 50) {
    const batch = mentionIds.slice(offset, offset + 50);
    const extra = await fetch(webhookUrl, {
      redirect: "error",
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "งานมาละโว้ย",
        content: `👤 ผู้รับผิดชอบ: ${batch.map((id) => `<@${id}>`).join(" ")}\n${messageUrl}`,
        allowed_mentions: { parse: [], users: batch },
      }),
      cache: "no-store",
    });
    if (!extra.ok) throw new Error(`DISCORD_${extra.status}`);
  }
  return messageUrl;
}
