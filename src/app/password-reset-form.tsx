"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordReset, resetPassword, type PasswordResetState } from "@/app/password-reset-actions";

export function PasswordResetForm({ token }: { token?: string }) {
  const resetting = token !== undefined;
  const [state, action, pending] = useActionState<PasswordResetState, FormData>(
    resetting ? resetPassword : requestPasswordReset, {},
  );
  return (
    <form action={action} className="stack-form">
      {resetting ? (
        <>
          <input type="hidden" name="token" value={token} />
          <label>
            รหัสผ่านใหม่
            <input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" aria-describedby="password-help" />
            <small id="password-help">อย่างน้อย 8 ตัวอักษร สูงสุด 72 ตัวอักษรภาษาอังกฤษ หรือ 24 ตัวอักษรภาษาไทย</small>
          </label>
          <label>
            ยืนยันรหัสผ่านใหม่
            <input name="confirmPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
          </label>
        </>
      ) : (
        <label>
          อีเมลที่ใช้ในบัญชี
          <input name="email" type="email" required maxLength={191} autoComplete="email" />
        </label>
      )}
      {state.error && <p role="alert">{state.error}</p>}
      {state.success && <p role="status">{state.success}</p>}
      <button className="button primary" type="submit" disabled={pending} aria-busy={pending}>
        {pending ? (resetting ? "กำลังบันทึก..." : "กำลังส่งคำขอ...") : (resetting ? "ตั้งรหัสผ่านใหม่" : "ส่งลิงก์รีเซ็ตรหัสผ่าน")}
      </button>
      {resetting && <Link href="/forgot-password">ขอลิงก์รีเซ็ตรหัสผ่านใหม่</Link>}
      <Link href="/">กลับหน้าเข้าสู่ระบบ</Link>
    </form>
  );
}
