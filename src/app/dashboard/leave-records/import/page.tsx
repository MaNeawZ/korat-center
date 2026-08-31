import { Notification } from "@/app/notification";
import { uploadLeaveRecords } from "@/app/leave-record-actions";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getLeaveRecordCount } from "@/lib/leave-records";

type Props = { searchParams: Promise<{ success?: string; error?: string }> };
export const dynamic = "force-dynamic";

export default async function ImportLeaveRecords({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "leave_import");
  const params = await searchParams;
  let total = 0;
  let tableReady = true;
  try {
    total = await getLeaveRecordCount();
  } catch {
    tableReady = false;
  }

  return (
    <main className="shell">
      <Notification success={params.success} error={params.error} />
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">CSV DATA IMPORT</p>
          <h1>อัปโหลดข้อมูลการลา</h1>
          <p className="subtitle">
            นำเข้าข้อมูลไปยัง app_leave_records และข้ามรายการเดิมจาก reference
            อัตโนมัติ
          </p>
        </div>
        <div className="counter">
          <strong>{tableReady ? total : "—"}</strong>
          <span>ข้อมูลในระบบ</span>
        </div>
      </header>
      <section className="panel dark-panel">
        <div className="section-heading">
          <span>CSV</span>
          <div>
            <h2>เลือกไฟล์ข้อมูลการลา</h2>
            <p>รองรับไฟล์ CSV ขนาดไม่เกิน 5 MB และอัปโหลดซ้ำได้</p>
          </div>
        </div>
        {!tableReady && (
          <div className="import-warning">
            ยังไม่พบตาราง app_leave_records กรุณารัน Migration 008 ก่อนอัปโหลด
          </div>
        )}
        <form action={uploadLeaveRecords} className="stack-form">
          <label>
            ไฟล์ CSV
            <input
              type="file"
              name="csv_file"
              accept=".csv,text/csv"
              required
            />
          </label>
          <p className="form-help">
            ระบบใช้คอลัมน์ reference ตรวจสอบรายการซ้ำ
            ข้อมูลเดิมจะไม่ถูกแก้ไขหรือบันทึกซ้ำ
          </p>
          <button
            className="button primary"
            type="submit"
            disabled={!tableReady}
          >
            อัปโหลดและนำเข้าข้อมูล
          </button>
        </form>
      </section>
    </main>
  );
}
