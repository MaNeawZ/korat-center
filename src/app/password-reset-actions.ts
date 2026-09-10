"use server";

import { hash } from "bcryptjs";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { clearSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { createResetToken, hashResetValue, resetEmailSchema, resetLink, resetPasswordSchema } from "@/lib/password-reset";
import { resetEmailConfig, sendResetEmail } from "@/lib/reset-email";

export type PasswordResetState = { error?: string; success?: string };

export async function requestPasswordReset(_state: PasswordResetState, formData: FormData): Promise<PasswordResetState> {
  const email = resetEmailSchema.safeParse(formData.get("email"));
  if (!email.success) return { error: "กรุณากรอกอีเมลให้ถูกต้อง" };
  const { token, tokenHash } = createResetToken();
  let link: string;
  try {
    resetEmailConfig();
    link = resetLink(token);
  } catch {
    console.error("Password reset SMTP configuration is missing or invalid");
    return { error: "ระบบส่งอีเมลยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ" };
  }
  try {
    const db = getSupabaseAdmin();
    const { data: recipient, error } = await db.rpc("request_password_reset", {
      p_email: email.data,
      p_email_hash: hashResetValue(email.data),
      p_token_hash: tokenHash,
    });
    if (error) throw error;
    if (recipient) {
      // SMTP latency must not reveal whether the submitted email has an account.
      after(async () => {
        try {
          await sendResetEmail(recipient, link);
        } catch {
          console.error("Password reset SMTP delivery failed");
          try {
            const { error: cleanupError } = await db.from("app_password_reset_tokens")
              .delete().eq("token_hash", tokenHash);
            if (cleanupError) throw cleanupError;
          } catch {
            console.error("Password reset token cleanup failed");
          }
        }
      });
    }
  } catch {
    console.error("Password reset request failed");
    return { error: "ระบบไม่พร้อมใช้งานชั่วคราว กรุณาลองใหม่ภายหลัง" };
  }
  return { success: "หากอีเมลนี้ตรงกับบัญชีในระบบ คุณจะได้รับลิงก์ตั้งรหัสผ่านใหม่ กรุณาตรวจสอบกล่องจดหมายและสแปม หากยังไม่ได้รับ สามารถขอใหม่ได้ใน 5 นาที" };
}

export async function resetPassword(_state: PasswordResetState, formData: FormData): Promise<PasswordResetState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { error: "กรุณากรอกรหัสผ่านให้ตรงกัน อย่างน้อย 8 ตัวอักษร และไม่ยาวเกินที่กำหนด" };
  try {
    const db = getSupabaseAdmin();
    const tokenHash = hashResetValue(parsed.data.token);
    const { data: valid, error: validationError } = await db.rpc("is_password_reset_valid", { p_token_hash: tokenHash });
    if (validationError) throw validationError;
    if (!valid) return { error: "ลิงก์ไม่ถูกต้อง หมดอายุ หรือถูกใช้แล้ว กรุณาขอลิงก์ใหม่" };
    const passwordHash = await hash(parsed.data.password, 12);
    const { data: consumed, error } = await db.rpc("consume_password_reset", {
      p_token_hash: tokenHash,
      p_password_hash: passwordHash,
    });
    if (error) throw error;
    if (!consumed) return { error: "ลิงก์ไม่ถูกต้อง หมดอายุ หรือถูกใช้แล้ว กรุณาขอลิงก์ใหม่" };
  } catch {
    console.error("Password reset failed");
    return { error: "บันทึกรหัสผ่านไม่สำเร็จ กรุณาลองใหม่ภายหลัง" };
  }
  await clearSession();
  redirect("/?success=" + encodeURIComponent("ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว กรุณาเข้าสู่ระบบ"));
}
