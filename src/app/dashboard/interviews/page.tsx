import { FilterForm, PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getInterviews } from "@/lib/interview-data";
import { decisionLabels, type InterviewDecision } from "@/lib/interviews";
import { interviewRoles, roleLabels, type InterviewRole } from "@/lib/interview-questions";
import styles from "./interviews.module.css";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ page?: string; q?: string; role?: string; decision?: string }> };
export default async function InterviewsPage({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "interviews");
  const params = await searchParams;
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.page ?? "1", 10) || 1));
  const search = (params.q ?? "").trim().slice(0, 150);
  const role = interviewRoles.includes(params.role as InterviewRole) ? params.role! : "";
  const decision = Object.hasOwn(decisionLabels, params.decision ?? "") ? params.decision! : "";
  const { items, count, available } = await getInterviews(page, search, role, decision);
  const pageHref = (number: number) => `?${new URLSearchParams({ q: search, role, decision, page: String(number) })}`;
  return (
    <main className={`shell ${styles.page}`}>
      <header className={styles.header}>
        <div><p className="eyebrow">JUNIOR DEVELOPER · INTERVIEW WORKSPACE</p><h1>มองเห็นศักยภาพ<br />ผ่านทุกบทสนทนา</h1><p>บันทึกการสัมภาษณ์เด็กจบใหม่ พร้อมคำถาม แนวคำตอบ และเกณฑ์ประเมินที่ชัดเจน</p></div>
        <div className={styles.saveActions}><Link href="/dashboard/interviews/questions" className={styles.secondary}>จัดการคำถามและคะแนน</Link><Link href="/dashboard/interviews/new" className={styles.primary}>+ เริ่มสัมภาษณ์ใหม่</Link></div>
      </header>
      <div className={styles.overview}>
        <div><span>01 / ROLE-BASED</span><h2>คำถามตรงสายงาน</h2><p>Frontend · Backend · Full Stack</p></div>
        <div><span>02 / BALANCED SCORE</span><h2>ทักษะ 50 : ศักยภาพ 50</h2><p>ให้คุณค่ากับวิธีคิดและความสามารถในการเรียนรู้</p></div>
        <div><span>03 / HUMAN DECISION</span><h2>หลักฐานก่อนตัดสินใจ</h2><p>คะแนนช่วยประกอบการสรุปผลของกรรมการ</p></div>
      </div>
      <section className={styles.card}>
        <div className={styles.sectionHead}><div><p className="eyebrow">INTERVIEW HISTORY</p><h2>ประวัติการสัมภาษณ์</h2></div><span className={styles.badge}>{count} รายการ</span></div>
        <FilterForm className={styles.filters}>
          <label>ค้นหาผู้สมัคร<input name="q" defaultValue={search} placeholder="ชื่อผู้สมัคร..." maxLength={150} /></label>
          <label>สายงาน<select name="role" defaultValue={role}><option value="">ทุกสายงาน</option>{interviewRoles.map((v) => <option key={v} value={v}>{roleLabels[v]}</option>)}</select></label>
          <label>ผลสัมภาษณ์<select name="decision" defaultValue={decision}><option value="">ทุกสถานะ</option>{Object.entries(decisionLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <PendingButton className={styles.secondary} pendingLabel="กำลังโหลด…">ค้นหา</PendingButton>
        </FilterForm>
        {!available ? <div role="alert" className={styles.notice}>ยังโหลดข้อมูลไม่ได้ กรุณาตรวจการเชื่อมต่อฐานข้อมูล หากเป็นการติดตั้งครั้งแรก ให้รัน migration <code>028_junior_interviews.sql</code></div> : items.length === 0 ? <div className={styles.empty}><span>◎</span><h3>{search || role || decision ? "ไม่พบรายการที่ตรงกับตัวกรอง" : "เริ่มต้นจากบทสนทนาแรก"}</h3><p>สร้างบันทึกผู้สมัคร เลือกสายงาน แล้วเริ่มประเมินทีละหมวด</p><Link href="/dashboard/interviews/new">เริ่มสัมภาษณ์ใหม่ →</Link></div> : <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>ผู้สมัคร</th><th>สายงาน</th><th>วันที่ / ผู้สัมภาษณ์</th><th>คะแนน</th><th>ผลสัมภาษณ์</th><th><span className="sr-only">จัดการ</span></th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><strong>{item.candidate_name}</strong><small>{item.candidate_code || "ไม่ได้ระบุรหัส"}</small></td><td><span className={styles.badge}>{roleLabels[item.role]}</span></td><td>{new Date(`${item.interview_date}T00:00:00+07:00`).toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" })}<small>{item.interviewer}</small></td><td><strong>{item.score === null ? "—" : `${Number(item.score).toFixed(1)}`}</strong><small>{item.score === null ? "ยังประเมินไม่ครบ" : "จาก 100 คะแนน"}</small></td><td><span className={`${styles.status} ${styles[item.decision]}`}>{decisionLabels[item.decision as InterviewDecision]}</span></td><td><Link className={styles.textLink} href={`/dashboard/interviews/${item.id}`}>เปิดบันทึก →</Link></td></tr>)}</tbody></table></div>}
        {count > 20 && <nav className={styles.pagination} aria-label="หน้าประวัติ">{page > 1 && <Link href={pageHref(page - 1)}>← หน้าก่อนหน้า</Link>}<span>หน้า {page} / {Math.ceil(count / 20)}</span>{page * 20 < count && <Link href={pageHref(page + 1)}>หน้าถัดไป →</Link>}</nav>}
      </section>
    </main>
  );
}
