import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { updateEmployee } from "@/app/employee-actions";
import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { getEmployee } from "@/lib/employees";
import { isWorkspaceUser } from "@/lib/access";
import { requirePageAccess } from "@/lib/page-access";
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};
export const dynamic = "force-dynamic";
export default async function EditEmployee({ params, searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "employees");
  if (actor.role !== "center_head" && !isWorkspaceUser(actor.username))
    redirect(
      "/dashboard/employees?error=เฉพาะหัวหน้าศูนย์เท่านั้นที่แก้ไขข้อมูลได้",
    );
  const { id } = await params,
    employee = await getEmployee(id);
  if (!employee) notFound();
  const messages = await searchParams;
  const startDate = employee.start_date.includes("T")
    ? employee.start_date.slice(0, 16)
    : employee.start_date;
  return (
    <main className="shell narrow">
      <Notification error={messages.error} />
      <Link className="back" href="/dashboard/employees">
        ← กลับหน้าข้อมูลพนักงาน
      </Link>
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>EDIT</span>
          <div>
            <h1>แก้ไขข้อมูลพนักงาน</h1>
            <p>
              {employee.first_name} {employee.last_name} · {employee.id}
            </p>
          </div>
        </div>
        <form
          action={updateEmployee.bind(null, employee.id)}
          className="work-form"
        >
          <label>
            รหัสพนักงาน
            <input
              name="id"
              required
              maxLength={100}
              defaultValue={employee.id}
            />
          </label>
          <label>
            สถานะ
            <select name="status" defaultValue={employee.status}>
              <option value="active">กำลังทำงาน</option>
              <option value="resigned">ลาออกแล้ว</option>
            </select>
          </label>
          <label>
            ชื่อจริง
            <input
              name="first_name"
              required
              maxLength={100}
              defaultValue={employee.first_name}
            />
          </label>
          <label>
            นามสกุล
            <input
              name="last_name"
              required
              maxLength={100}
              defaultValue={employee.last_name}
            />
          </label>
          <label>
            ชื่อเล่น <span>(ไม่บังคับ)</span>
            <input
              name="nick_name"
              maxLength={100}
              defaultValue={employee.nick_name ?? ""}
            />
          </label>
          <label>
            ตำแหน่ง
            <input
              name="position_name"
              required
              maxLength={150}
              defaultValue={employee.position_name}
            />
          </label>
          <label className="span-2">
            วันและเวลาเริ่มงาน
            <input
              name="start_date"
              type="datetime-local"
              required
              defaultValue={startDate}
            />
          </label>
          <div className="form-actions span-2">
            <Link className="button secondary" href="/dashboard/employees">
              ยกเลิก
            </Link>
            <PendingButton className="button primary">
              บันทึกการเปลี่ยนแปลง
            </PendingButton>
          </div>
        </form>
      </section>
    </main>
  );
}
