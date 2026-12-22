import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createEmployee } from "@/app/employee-actions";
import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { isWorkspaceUser } from "@/lib/access";
import { requirePageAccess } from "@/lib/page-access";

type Props = { searchParams: Promise<{ error?: string }> };
export const dynamic = "force-dynamic";

export default async function NewEmployee({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "employees");
  if (actor.role !== "center_head" && !isWorkspaceUser(actor.username))
    redirect(
      "/dashboard/employees?error=เฉพาะหัวหน้าศูนย์เท่านั้นที่เพิ่มข้อมูลพนักงานได้",
    );
  const { error } = await searchParams;
  return (
    <main className="shell narrow">
      <Notification error={error} />
      <Link className="back" href="/dashboard/employees">
        ← กลับหน้าข้อมูลพนักงาน
      </Link>
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>NEW</span>
          <div>
            <h1>เพิ่มพนักงาน</h1>
            <p>กรอกข้อมูลพนักงานใหม่ให้ครบถ้วน</p>
          </div>
        </div>
        <form action={createEmployee} className="work-form">
          <label>
            รหัสพนักงาน
            <input
              name="id"
              required
              maxLength={100}
              placeholder="เช่น 66411"
            />
          </label>
          <label>
            สถานะ
            <select name="status" defaultValue="active">
              <option value="active">กำลังทำงาน</option>
              <option value="resigned">ลาออกแล้ว</option>
            </select>
          </label>
          <label>
            ชื่อจริง
            <input name="first_name" required maxLength={100} />
          </label>
          <label>
            นามสกุล
            <input name="last_name" required maxLength={100} />
          </label>
          <label>
            ชื่อเล่น <span>(ไม่บังคับ)</span>
            <input name="nick_name" maxLength={100} />
          </label>
          <label>
            ตำแหน่ง
            <input name="position_name" required maxLength={150} />
          </label>
          <label className="span-2">
            วันและเวลาเริ่มงาน
            <input name="start_date" type="datetime-local" required />
          </label>
          <div className="form-actions span-2">
            <Link className="button secondary" href="/dashboard/employees">
              ยกเลิก
            </Link>
            <PendingButton className="button primary" pendingLabel="กำลังเพิ่ม…">
              เพิ่มพนักงาน
            </PendingButton>
          </div>
        </form>
      </section>
    </main>
  );
}
