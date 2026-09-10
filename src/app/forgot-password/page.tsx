import { PasswordResetForm } from "@/app/password-reset-form";

export const metadata = { title: "ลืมรหัสผ่าน | TeamSpace" };
export const runtime = "nodejs";
export const maxDuration = 60;

export default function ForgotPassword() {
  return (
    <main className="shell narrow">
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>ACCOUNT</span>
          <div><h1>ลืมรหัสผ่าน</h1><p>กรอกอีเมลเพื่อรับลิงก์ตั้งรหัสผ่านใหม่</p></div>
        </div>
        <PasswordResetForm />
      </section>
    </main>
  );
}
