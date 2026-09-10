import { redirect } from "next/navigation";
import Link from "next/link";
import { login } from "@/app/actions";
import { LoginButton } from "@/app/login-button";
import { Notification } from "@/app/notification";
import { getSession } from "@/lib/auth";
type Props = { searchParams: Promise<{ error?: string; success?: string; next?: string }> };
export default async function Login({ searchParams }: Props) {
  const { error, success, next } = await searchParams;
  if (await getSession()) redirect(next === "/portfolio" ? "/portfolio" : "/dashboard");
  return (
    <main className="login-page">
      <Notification error={error} success={success} />
      <section className="login-brand">
        <p className="eyebrow">USERSPACE / SECURE ACCESS</p>
        <h1>
          .<br />.
        </h1>
        <p>...</p>
        <div className="role-chips">
          <span>Superadmin</span>
          <span>Admin</span>
          <span>Normal</span>
        </div>
      </section>
      <section className="login-card">
        <div>
          <p className="eyebrow">WELCOME BACK</p>
          <h2>เข้าสู่ระบบ</h2>
          <p className="muted">เข้าสู่ระบบด้วยชื่อผู้ใช้และรหัสผ่าน</p>
        </div>
        <form action={login} className="stack-form">
          <input type="hidden" name="next" value={next === "/portfolio" ? "/portfolio" : ""} />
          <label>
            ชื่อผู้ใช้
            <input
              type="text"
              name="username"
              required
              autoComplete="username"
              autoCapitalize="none"
              placeholder="username"
            />
          </label>
          <label>
            รหัสผ่าน
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
            />
          </label>
          <LoginButton />
          <Link href="/forgot-password">ลืมรหัสผ่าน?</Link>
        </form>
      </section>
    </main>
  );
}
