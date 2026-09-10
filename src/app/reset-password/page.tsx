import Link from "next/link";
import { PasswordResetForm } from "@/app/password-reset-form";
import { hashResetValue, resetTokenSchema } from "@/lib/password-reset";
import { getSupabaseAdmin } from "@/lib/supabase";

export const metadata = {
  title: "ตั้งรหัสผ่านใหม่ | TeamSpace",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export const runtime = "nodejs";

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  let valid = false;
  let unavailable = false;
  if (resetTokenSchema.safeParse(token).success) {
    try {
      const { data, error } = await getSupabaseAdmin().rpc("is_password_reset_valid", { p_token_hash: hashResetValue(token!) });
      if (error) throw error;
      valid = data === true;
    } catch {
      unavailable = true;
    }
  }
  return (
    <main className="shell narrow">
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>ACCOUNT</span>
          <div><h1>ตั้งรหัสผ่านใหม่</h1><p>ลิงก์ใช้ได้ครั้งเดียวภายใน 30 นาทีหลังส่งคำขอ</p></div>
        </div>
        {valid ? <PasswordResetForm token={token} /> : (
          <div className="stack-form">
            <p role="alert">{unavailable ? "ระบบไม่พร้อมใช้งานชั่วคราว กรุณาลองเปิดลิงก์อีกครั้งภายหลัง" : "ลิงก์ไม่ถูกต้อง หมดอายุ หรือถูกใช้แล้ว กรุณาขอลิงก์ใหม่"}</p>
            <Link href="/forgot-password">ขอลิงก์รีเซ็ตรหัสผ่านใหม่</Link>
            <Link href="/">กลับหน้าเข้าสู่ระบบ</Link>
          </div>
        )}
      </section>
    </main>
  );
}
