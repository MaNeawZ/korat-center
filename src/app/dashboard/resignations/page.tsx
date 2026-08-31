import { Notification } from "@/app/notification";
import { ResignationForm } from "@/app/resignation-form";
import { ResignationDataTable } from "@/app/resignation-data-table";
import { requireUser } from "@/lib/auth";
import { getResignations } from "@/lib/resignations";
import { requirePageAccess } from "@/lib/page-access";
type Props = { searchParams: Promise<{ success?: string; error?: string }> };
export const dynamic = "force-dynamic";
export default async function Resignations({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "resignations");
  const messages = await searchParams,
    items = await getResignations();
  return (
    <main className="shell">
      <Notification {...messages} />
      <header className="page-head">
        <p className="eyebrow">EMPLOYEE OFFBOARDING</p>
        <h1>พนักงานลาออก</h1>
        <p className="subtitle">
          แจ้งและเก็บประวัติพนักงานที่สิ้นสุดการทำงานในแต่ละศูนย์
        </p>
      </header>
      <section className="panel dark-panel resignation-form-panel">
        <div className="section-heading">
          <span>NEW</span>
          <div>
            <h2>แจ้งพนักงานลาออก</h2>
            <p>กรอกข้อมูลพนักงาน หน่วยงานที่รับผิดชอบ และวันทำงานสุดท้าย</p>
          </div>
        </div>
        <ResignationForm />
      </section>
      <section className="resignation-history">
        <div className="history-heading">
          <div>
            <p className="eyebrow">OFFBOARDING HISTORY</p>
            <h2>ประวัติพนักงานลาออก</h2>
          </div>
          <span>{items.length} รายการ</span>
        </div>
        <ResignationDataTable resignations={items} canDelete />
      </section>
    </main>
  );
}
