import { redirect } from "next/navigation";
import Link from "next/link";
import { login } from "@/app/actions";
import { LoginButton } from "@/app/login-button";
import { Notification } from "@/app/notification";
import { getSession } from "@/lib/auth";
import { LoginPassword } from "./login-password";
import { LoginIcon } from "./login-icon";
import styles from "./login.module.css";
type Props = {
  searchParams: Promise<{ error?: string; success?: string; next?: string }>;
};
export default async function Login({ searchParams }: Props) {
  const { error, success, next } = await searchParams;
  if (await getSession())
    redirect(next === "/portfolio" ? "/portfolio" : "/dashboard");
  return (
    <main className={styles.page}>
      <Notification error={error} success={success} />
      <div className={styles.shell}>
        <section className={styles.brand} aria-labelledby="welcome-heading">
          <div className={styles.wordmark}>
            <span className={styles.logo}>
              <LoginIcon name="mark" />
            </span>
            <span>
              TeamSpace<span className={styles.brandDot}>.</span>
            </span>
          </div>
          <div className={styles.story}>
            <p className={styles.eyebrow}>
              <span /> YOUR TEAM. YOUR SPACE.
            </p>
            <h1 id="welcome-heading">
              ทีมเดียวกัน.
              <br />
              <span>ไปได้ไกลกว่า.</span>
            </h1>
            <p className={styles.description}>
              เชื่อมคน เชื่อมงาน ให้ทุกวันไปข้างหน้า
              <br />
              พื้นที่ทำงานที่รวมทุกเรื่องของทีมไว้ด้วยกัน
            </p>
          </div>
          <div className={styles.visual} aria-hidden="true">
            <svg className={styles.orbits} viewBox="0 0 560 300" fill="none">
              <defs>
                <linearGradient
                  id="orbit-gradient"
                  x1="50"
                  y1="20"
                  x2="470"
                  y2="270"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#b6f4d9" stopOpacity=".65" />
                  <stop offset=".5" stopColor="#94a5dc" stopOpacity=".15" />
                  <stop offset="1" stopColor="#aaa1ed" stopOpacity=".7" />
                </linearGradient>
              </defs>
              <ellipse
                cx="280"
                cy="150"
                rx="246"
                ry="102"
                transform="rotate(-18 280 150)"
                stroke="url(#orbit-gradient)"
              />
              <ellipse
                cx="280"
                cy="150"
                rx="195"
                ry="77"
                transform="rotate(23 280 150)"
                stroke="url(#orbit-gradient)"
              />
              <ellipse
                cx="280"
                cy="150"
                rx="136"
                ry="136"
                stroke="#d1e4ff"
                strokeOpacity=".08"
                strokeDasharray="3 7"
              />
              <path
                d="M113 93 280 150 448 214M280 150 408 58"
                stroke="#c6e6ed"
                strokeOpacity=".22"
                strokeDasharray="4 6"
              />
              <circle cx="69" cy="197" r="4" fill="#b6f4d9" />
              <circle cx="425" cy="64" r="5" fill="#b9b0f2" />
              <circle cx="362" cy="247" r="3" fill="#b6f4d9" />
            </svg>
            <div className={styles.core}>
              <LoginIcon name="mark" />
            </div>
            <div className={`${styles.floatingCard} ${styles.projectCard}`}>
              <span className={styles.cardIcon}>
                <LoginIcon name="projects" />
              </span>
              <div>
                <small>EVERY IDEA, IN MOTION</small>
                <strong>ทุกงาน เดินหน้าไปด้วยกัน</strong>
              </div>
              <div className={styles.progress}>
                <i />
                <i />
                <i />
                <i />
              </div>
            </div>
            <div className={`${styles.floatingCard} ${styles.teamCard}`}>
              <div className={styles.avatars}>
                <span>
                  <LoginIcon name="user" />
                </span>
                <span>
                  <LoginIcon name="user" />
                </span>
                <span>
                  <LoginIcon name="user" />
                </span>
              </div>
              <strong>พื้นที่ของทุกคนในทีม</strong>
              <small>BETTER, TOGETHER.</small>
            </div>
            <div className={styles.connected}>
              <span /> เชื่อมทุกการทำงาน
            </div>
          </div>
          <div className={styles.brandFooter}>
            <span>
              <LoginIcon name="projects" /> จัดการโปรเจกต์
            </span>
            <span>
              <LoginIcon name="team" /> ดูแลทีม
            </span>
            <span>
              <LoginIcon name="check" /> ติดตามงาน
            </span>
          </div>
        </section>
        <section className={styles.formPanel} aria-labelledby="login-heading">
          <div className={styles.panelTop}>
            <span className={styles.smallMark}>TEAMSPACE / WORKSPACE</span>
            <LoginIcon name="spark" />
          </div>
          <div className={styles.formContent}>
            <div className={styles.welcomeIcon}>
              <LoginIcon name="door" />
            </div>
            <p className={styles.formEyebrow}>LET’S MAKE TODAY COUNT</p>
            <h2 id="login-heading">ยินดีต้อนรับกลับมา</h2>
            <p className={styles.formIntro}>
              พร้อมเริ่มวันดี ๆ แล้วหรือยัง? เข้าสู่พื้นที่ของคุณได้เลย
            </p>
            <form action={login} className={styles.form}>
              <input
                type="hidden"
                name="next"
                value={next === "/portfolio" ? "/portfolio" : ""}
              />
              <div className={styles.field}>
                <label htmlFor="login-username">ชื่อผู้ใช้</label>
                <div className={styles.inputWrap}>
                  <LoginIcon name="user" />
                  <input
                    id="login-username"
                    type="text"
                    name="username"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="กรอกชื่อผู้ใช้ของคุณ"
                  />
                </div>
              </div>
              <LoginPassword />
              <div className={styles.formLinks}>
                <Link href="/forgot-password">ลืมรหัสผ่าน?</Link>
              </div>
              <LoginButton className={styles.submit} />
            </form>
            <p className={styles.accountHelp}>
              ยังไม่มีบัญชีใช้งาน? <span>ติดต่อผู้ดูแลระบบของคุณ</span>
            </p>
          </div>
          <div className={styles.panelFooter}>
            <LoginIcon name="lock" />
            <span>พื้นที่ทำงานสำหรับสมาชิกในทีม</span>
            <span className={styles.footerDot}>·</span>
            <span>TeamSpace</span>
          </div>
        </section>
      </div>
    </main>
  );
}
