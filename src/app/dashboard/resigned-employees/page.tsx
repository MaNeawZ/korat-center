import { Notification } from "@/app/notification";
import { ResignationDataTable } from "@/app/resignation-data-table";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getResignations } from "@/lib/resignations";

type Props = { searchParams: Promise<{ success?: string; error?: string }> };
export const dynamic = "force-dynamic";

export default async function ResignedEmployees({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "resigned_employees");
  const params = await searchParams;
  const resignations = await getResignations();

  return (
    <main className="shell">
      <Notification success={params.success} error={params.error} />
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">FORMER EMPLOYEE DIRECTORY</p>
          <h1>ข้อมูลพนักงานที่ลาออก</h1>
          <p className="subtitle">
            ข้อมูลจาก app_employee_resignations ค้นหาและเรียงลำดับได้ทุกคอลัมน์
          </p>
        </div>
        <div className="counter">
          <strong>{resignations.length}</strong>
          <span>รายการลาออก</span>
        </div>
      </header>
      <ResignationDataTable resignations={resignations} />
    </main>
  );
}
