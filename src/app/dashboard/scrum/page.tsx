import { FilterForm, PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getVisibleProjects } from "@/lib/work";
import { getScrumRecords } from "@/lib/scrum-data";
import { canLeadScrum } from "@/lib/scrum";
import { ScrumBoard } from "./scrum-board";
import styles from "./scrum.module.css";

export const dynamic = "force-dynamic";

export default async function ScrumPage({ searchParams }: {
  searchParams: Promise<{ project?: string; date?: string }>;
}) {
  const actor = await requireUser();
  await requirePageAccess(actor, "scrum");
  const [params, projects] = await Promise.all([searchParams, getVisibleProjects(actor)]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const selectedDate = z.iso.date().safeParse(params.date);
  const date = selectedDate.success ? selectedDate.data : today;
  const project = projects.find((item) => item.id === Number(params.project)) ?? projects[0];
  const result = project ? await getScrumRecords(project.id, date) : null;
  return (
    <main className="shell">
      <header className="dashboard-hero">
        <div><p className="eyebrow">DAILY SCRUM</p><h1>Scrum ทีม</h1>
          <p className="subtitle">คุยงานรายวันของแต่ละโปรเจกต์ ติดตามสิ่งที่ทำ แผนถัดไป และปัญหาที่ต้องช่วยกันแก้</p></div>
      </header>
      {!project ? <section className="panel empty-state"><b>ยังไม่มีโปรเจกต์ที่คุณเข้าถึงได้</b>
        <p>ให้ผู้ดูแลเพิ่มคุณเป็นสมาชิกโปรเจกต์ก่อนเริ่มบันทึก Scrum</p></section> : <>
        <section className={`panel ${styles.selector}`}>
          <FilterForm className={styles.selectorForm}>
            <label>โปรเจกต์<select name="project" defaultValue={project.id}>
              {projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>
            <label>วันที่ Scrum<input type="date" name="date" defaultValue={date} required /></label>
            <PendingButton className="button primary" pendingLabel="กำลังโหลด…">แสดง Scrum</PendingButton>
            <Link className="button secondary" href={`/dashboard/scrum?project=${project.id}&date=${today}`}>วันนี้</Link>
          </FilterForm>
          <p className={styles.hint}>เลือกวันที่เพื่อดูประวัติย้อนหลัง · สมาชิกบันทึกของตัวเอง หัวหน้าบันทึกให้สมาชิกได้</p>
        </section>
        {!result?.available ? <section className="panel empty-state" role="alert"><b>ยังไม่สามารถโหลด Scrum ได้</b>
          <p>กรุณาลองอีกครั้ง หรือติดต่อผู้ดูแลระบบ</p></section> : <ScrumBoard key={`${project.id}:${date}`}
            projectId={project.id} projectName={project.name} date={date}
            members={project.app_project_members.map((member) => ({ id: member.user_id, name: member.app_users?.name ?? `#${member.user_id}` }))}
            records={result.records} currentUserId={actor.id} canLead={canLeadScrum(actor)} />}
      </>}
    </main>
  );
}
