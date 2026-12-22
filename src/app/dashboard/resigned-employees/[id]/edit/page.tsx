import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Notification } from "@/app/notification";
import { updateResignation } from "@/app/resignation-actions";
import { requireUser } from "@/lib/auth";
import { canAccessHr } from "@/lib/access";
import { requirePageAccess } from "@/lib/page-access";
import { getResignation } from "@/lib/resignations";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};

export const dynamic = "force-dynamic";

const departments = ["Dev", "BA", "UX", "UI", "DevOp", "Tester"] as const;

export default async function EditResignation({ params, searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "resigned_employees");
  if (!canAccessHr(actor.role, actor.username))
    redirect("/dashboard?error=คุณไม่มีสิทธิ์แก้ไขข้อมูลพนักงานที่ลาออก");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const resignation = await getResignation(id);
  if (!resignation) notFound();
  const { error } = await searchParams;
  const years = Math.floor(resignation.tenure_months / 12);
  const months = resignation.tenure_months % 12;

  return (
    <main className="shell narrow">
      <Notification error={error} />
      <Link className="back" href="/dashboard/resigned-employees">
        ← กลับหน้าข้อมูลพนักงานที่ลาออก
      </Link>
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>EDIT</span>
          <div>
            <h1>แก้ไขข้อมูลพนักงานที่ลาออก</h1>
            <p>{resignation.employee_code}</p>
          </div>
        </div>
        <form
          action={updateResignation.bind(null, resignation.id)}
          className="work-form"
        >
          <label>
            ศูนย์
            <input
              name="center_name"
              required
              maxLength={150}
              defaultValue={resignation.center_name}
            />
          </label>
          <label>
            รหัสพนักงาน
            <input
              name="employee_code"
              required
              maxLength={50}
              defaultValue={resignation.employee_code}
            />
          </label>
          <label>
            ชื่อจริง
            <input
              name="first_name"
              required
              maxLength={100}
              defaultValue={resignation.first_name}
            />
          </label>
          <label>
            นามสกุล
            <input
              name="last_name"
              required
              maxLength={100}
              defaultValue={resignation.last_name}
            />
          </label>
          <label>
            ชื่อเล่น
            <input
              name="nickname"
              maxLength={100}
              defaultValue={resignation.nickname ?? ""}
            />
          </label>
          <label>
            อายุงาน (ปี)
            <input
              name="tenure_years"
              type="number"
              required
              min="0"
              max="100"
              defaultValue={years}
            />
          </label>
          <label>
            อายุงาน (เดือนที่เหลือ)
            <input
              name="tenure_months"
              type="number"
              required
              min="0"
              max="11"
              defaultValue={months}
            />
          </label>
          <label>
            ส่วนงาน
            <select name="department" defaultValue={resignation.department}>
              {departments.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </label>
          <label>
            JV ที่รับผิดชอบ
            <input
              name="jv_name"
              required
              maxLength={150}
              defaultValue={resignation.jv_name}
            />
          </label>
          <label className="span-2">
            งานที่รับผิดชอบ
            <textarea
              name="responsibility"
              required
              rows={5}
              defaultValue={resignation.responsibility}
            />
          </label>
          <label className="span-2">
            เหตุผลการลาออก
            <textarea
              name="resignation_reason"
              required
              rows={5}
              defaultValue={resignation.resignation_reason}
            />
          </label>
          <label>
            วันทำงานสุดท้าย
            <input
              name="last_working_date"
              type="date"
              required
              defaultValue={resignation.last_working_date}
            />
          </label>
          <div className="form-actions span-2">
            <Link
              className="button secondary"
              href="/dashboard/resigned-employees"
            >
              ยกเลิก
            </Link>
            <PendingButton className="button primary">
              บันทึกการแก้ไข
            </PendingButton>
          </div>
        </form>
      </section>
    </main>
  );
}
