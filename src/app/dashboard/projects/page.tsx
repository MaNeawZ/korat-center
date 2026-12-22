import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { createProject } from "@/app/work-actions";
import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { getUserOptions } from "@/lib/users";
import { getVisibleProjects } from "@/lib/work";
import { isWorkspaceUser } from "@/lib/access";
import { requirePageAccess } from "@/lib/page-access";
type Props = { searchParams: Promise<{ success?: string; error?: string }> };
export const dynamic = "force-dynamic";
export default async function Projects({ searchParams }: Props) {
  const u = await requireUser();
  await requirePageAccess(u, "projects");
  const p = await searchParams,
    [projects, users] = await Promise.all([
      getVisibleProjects(u),
      isWorkspaceUser(u.username) ? getUserOptions() : [],
    ]);
  return (
    <main className="shell">
      <Notification {...p} />
      <header className="page-head">
        <p className="eyebrow">PROJECT PORTFOLIO</p>
        <h1>โปรเจกต์ของทีม</h1>
        <p className="subtitle">
          รวมสมาชิก กำหนดเวลา และความคืบหน้าไว้ในที่เดียว
        </p>
      </header>
      {isWorkspaceUser(u.username) && (
        <section className="panel dark-panel">
          <div className="section-heading">
            <span>NEW</span>
            <div>
              <h2>สร้างโปรเจกต์</h2>
              <p>เลือกสมาชิกได้หลายคน</p>
            </div>
          </div>
          <form action={createProject} className="work-form">
            <label>
              ชื่อโปรเจกต์
              <input name="name" required />
            </label>
            <label>
              สถานะ
              <select name="status">
                <option value="planning">กำลังวางแผน</option>
                <option value="active">กำลังทำ</option>
                <option value="on_hold">พักไว้</option>
                <option value="done">เสร็จแล้ว</option>
              </select>
            </label>
            <label>
              วันเริ่ม
              <input name="start_date" type="date" />
            </label>
            <label>
              กำหนดเสร็จ
              <input name="due_date" type="date" />
            </label>
            <label className="span-2">
              รายละเอียด
              <textarea name="description" rows={3} />
            </label>
            <label className="span-2">
              สมาชิก
              <select
                name="member_ids"
                multiple
                size={Math.min(users.length, 5)}
              >
                {users.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name} — {x.role}
                  </option>
                ))}
              </select>
            </label>
            <PendingButton className="button primary" pendingLabel="กำลังสร้าง…">
              สร้างโปรเจกต์
            </PendingButton>
          </form>
        </section>
      )}
      <section className="project-grid">
        {projects.map((x) => (
          <article className="panel project-card" key={x.id}>
            <span className={`role role-${x.status}`}>{x.status}</span>
            <h2>{x.name}</h2>
            <p>{x.description || "ไม่มีรายละเอียด"}</p>
            <div className="project-meta">
              <span>เริ่ม {x.start_date || "—"}</span>
              <span>ครบกำหนด {x.due_date || "—"}</span>
            </div>
            <div className="member-row">
              {x.app_project_members.map((m) => (
                <span key={m.user_id}>
                  {m.app_users?.name || `#${m.user_id}`}
                </span>
              ))}
            </div>
            <Link
              className="button secondary project-members-link"
              href={`/dashboard/projects/${x.id}/members`}
            >
              จัดการสมาชิก
            </Link>
          </article>
        ))}
      </section>
    </main>
  );
}
