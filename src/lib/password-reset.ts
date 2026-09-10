import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

export const resetEmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(191));
export const resetTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const resetPasswordSchema = z.object({
  token: resetTokenSchema,
  password: z.string().min(8).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword);

export function hashResetValue(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function createResetToken() {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: hashResetValue(token) };
}

export function resetLink(token: string) {
  const origin = new URL(process.env.APP_URL ?? "");
  if (origin.username || origin.password || (origin.protocol !== "https:" &&
    !(origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname)))) {
    throw new Error("APP_URL must use HTTPS (HTTP is allowed for localhost)");
  }
  const link = new URL("/reset-password", origin.origin);
  link.searchParams.set("token", token);
  return link.toString();
}
