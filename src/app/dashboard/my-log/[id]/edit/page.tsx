import Link from "next/link";
import { notFound } from "next/navigation";
import { Notification } from "@/app/notification";
import { updatePrivateWorkLog } from "@/app/work-actions";
import { WorkLogForm } from "@/app/work-log-form";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getMyLog } from "@/lib/work";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};
export const dynamic = "force-dynamic";

export default async function EditPrivateLog({ params, searchParams }: Props) {
  const user = await requireUser();
  await requirePageAccess(user, "private_log");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const log = await getMyLog(id, user.id);
  if (!log) notFound();
  return (
    <main className="shell narrow">
      <Notification {...await searchParams} />
      <Link className="back" href="/dashboard/my-log">
        ← กลับหน้าบันทึกส่วนตัว
      </Link>
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>EDIT</span>
          <div>
            <h1>แก้ไขบันทึกข้อมูล</h1>
            <p>แก้ไขได้เฉพาะบันทึกส่วนตัวที่เป็นของคุณเท่านั้น</p>
          </div>
        </div>
        <WorkLogForm
          projects={[]}
          visibility="private"
          action={updatePrivateWorkLog.bind(null, log.id)}
          initial={log}
          submitLabel="บันทึกการแก้ไข"
        />
      </section>
    </main>
  );
}
