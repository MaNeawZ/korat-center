import Link from "next/link";
import { Notification } from "@/app/notification";
import { WorkLogForm } from "@/app/work-log-form";
import { requireUser } from "@/lib/auth";
import { getMyLogs } from "@/lib/work";
import { pageRange } from "@/lib/page-range";
import { PageLinks } from "@/app/page-links";
import { Suspense } from "react";
import { requirePageAccess } from "@/lib/page-access";
type Props = { searchParams: Promise<{ success?: string; error?: string; page?: string }> };
export const dynamic = "force-dynamic";
export default async function MyLog({ searchParams }: Props) {
  const user = await requireUser();
  await requirePageAccess(user, "private_log");
  const messages = await searchParams;
  const range = pageRange(messages.page, 20);
  return (
    <main className="shell">
      <Notification {...messages} />
      <header className="page-head">
        <p className="eyebrow">PRIVATE / FOR YOUR EYES ONLY</p>
        <h1>บันทึกส่วนตัว</h1>
        <p className="subtitle">
          พื้นที่นี้มีเพียงคุณเท่านั้นที่อ่านได้ รวมถึง Superadmin
          ก็ไม่สามารถเปิดดูได้
        </p>
      </header>
      <section className="panel dark-panel">
        <div className="section-heading">
          <span>LOG</span>
          <div>
            <h2>วันนี้ทำอะไรบ้าง</h2>
            <p>บันทึกงาน ความคิด ปัญหา และแผนวันถัดไป</p>
          </div>
        </div>
        <WorkLogForm projects={[]} visibility="private" />
      </section>
      <section className="timeline" id="logs">
        <Suspense key={range.page} fallback={<div className="panel route-placeholder" role="status">กำลังโหลดบันทึก…</div>}>
          <LogHistory id={user.id} range={range} />
        </Suspense>
      </section>
    </main>
  );
}

async function LogHistory({ id, range }: { id: number; range: ReturnType<typeof pageRange> }) {
  const { logs, count } = await getMyLogs(id, range.from, range.to);
  return (
    <>
        {logs.map((log) => (
          <article className="timeline-item" key={log.id}>
            <time>{log.work_date}</time>
            <div className="panel">
              <span className={`role role-${log.status}`}>{log.status}</span>
              <h2>{log.title}</h2>
              <p>{log.detail}</p>
              {log.blocker && (
                <p>
                  <strong>ติดปัญหา:</strong> {log.blocker}
                </p>
              )}
              {log.next_plan && (
                <p>
                  <strong>แผนถัดไป:</strong> {log.next_plan}
                </p>
              )}
              <small>{log.minutes_spent} นาที</small>
              <div className="log-actions">
                <Link
                  className="button secondary"
                  href={`/dashboard/my-log/${log.id}/edit`}
                >
                  แก้ไขข้อมูล
                </Link>
              </div>
            </div>
          </article>
        ))}
      <PageLinks page={range.page} size={range.size} count={count} anchor="logs" />
    </>
  );
}
