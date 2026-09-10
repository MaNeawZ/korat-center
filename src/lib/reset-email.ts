import "server-only";
import nodemailer from "nodemailer";
import { z } from "zod";

const smtpSchema = z.object({
  host: z.string().trim().min(1),
  port: z.coerce.number().int().min(1).max(65535),
  user: z.email(),
  pass: z.string().min(1),
  from: z.email(),
});

export function resetEmailConfig() {
  return smtpSchema.parse({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT ?? "465",
    user: process.env.SMTP_USER?.trim(),
    pass: process.env.SMTP_PASS,
    from: (process.env.SMTP_FROM || process.env.SMTP_USER)?.trim(),
  });
}

export async function sendResetEmail(email: string, link: string) {
  const config = resetEmailConfig();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    requireTLS: config.port !== 465,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  const result = await transporter.sendMail({
    from: { name: "TeamSpace", address: config.from },
    to: email,
    subject: "ตั้งรหัสผ่านใหม่สำหรับบัญชี TeamSpace",
    text: `คุณได้รับอีเมลนี้เนื่องจากมีการขอตั้งรหัสผ่านใหม่สำหรับบัญชี TeamSpace\n\nเปิดลิงก์นี้เพื่อตั้งรหัสผ่านใหม่:\n${link}\n\nลิงก์ใช้ได้ครั้งเดียวและหมดอายุภายใน 30 นาที หากคุณไม่ได้ส่งคำขอ สามารถละเว้นอีเมลนี้ได้ รหัสผ่านจะยังไม่เปลี่ยนแปลง`,
  });
  if (!result.accepted.length) throw new Error("SMTP did not accept the reset email");
}
