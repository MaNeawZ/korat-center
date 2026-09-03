import "server-only";

type DiscordTaskPayload = {
  projectName: string;
  caseCode: string;
  workType: string;
  priority: string;
  status: string;
  assigneeName: string;
  note: string;
  startDate: string;
  dueDate: string;
  submittedBy: string;
  files: File[];
};

const webhookByProject: Record<string, string | undefined> = {
  chapanakij: process.env.DISCORD_WEBHOOK_CHAPANAKIJ,
  watmangkorn: process.env.DISCORD_WEBHOOK_WATMANGKORN,
};

function getWebhookUrl(projectName: string) {
  const key = projectName.trim().toLowerCase().replace(/^project\s+/, "");
  const value = webhookByProject[key];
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
  const webhookUrl = getWebhookUrl(payload.projectName);
  const body = new FormData();
  body.set(
    "payload_json",
    JSON.stringify({
      username: "TeamSpace Project Tasks",
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: `${payload.caseCode} · ${payload.projectName}`,
          description: payload.note.slice(0, 4000) || "ไม่ได้ระบุรายละเอียด",
          color: payload.priority === "urgent" ? 0xc0392b : 0x4353b7,
          fields: [
            { name: "ประเภทงาน", value: payload.workType, inline: true },
            { name: "Priority", value: payload.priority, inline: true },
            { name: "สถานะ", value: payload.status, inline: true },
            { name: "ผู้รับผิดชอบ", value: payload.assigneeName, inline: true },
            { name: "วันเริ่ม", value: payload.startDate || "—", inline: true },
            { name: "กำหนดเสร็จ", value: payload.dueDate || "—", inline: true },
            { name: "บันทึกโดย", value: payload.submittedBy, inline: false },
          ],
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  );
  payload.files.forEach((file, index) => body.append(`files[${index}]`, file));

  const response = await fetch(webhookUrl, {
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
    const metadataResponse = await fetch(metadataUrl, { cache: "no-store" });
    if (metadataResponse.ok) {
      const metadata = (await metadataResponse.json()) as { guild_id?: string };
      guildId = metadata.guild_id;
    }
  }
  if (!message.id || !message.channel_id || !guildId)
    throw new Error("DISCORD_MESSAGE_INVALID");
  return `https://discord.com/channels/${guildId}/${message.channel_id}/${message.id}`;
}
