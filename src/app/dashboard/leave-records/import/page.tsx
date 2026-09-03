import { Notification } from "@/app/notification";
import { uploadLeaveRecords } from "@/app/leave-record-actions";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import {
  getLatestLeaveRecordImport,
  getLeaveRecordCount,
} from "@/lib/leave-records";

type Props = { searchParams: Promise<{ success?: string; error?: string }> };
export const dynamic = "force-dynamic";

function formatLatestImport(value: string | null) {
  if (!value) return null;

  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(new Date(value));
}

export default async function ImportLeaveRecords({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "leave_import");
  const params = await searchParams;
  let total = 0;
  let latestImport: string | null = null;
  let tableReady = true;
  try {
    [total, latestImport] = await Promise.all([
      getLeaveRecordCount(),
      getLatestLeaveRecordImport(),
    ]);
  } catch {
    tableReady = false;
  }

  const latestImportLabel = formatLatestImport(latestImport);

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
        <div className="leave-import-stats">
          <div className="latest-import">
            <span className="latest-import-dot" aria-hidden="true" />
            <div>
              <span>อัปโหลดข้อมูลล่าสุด</span>
              <strong>
                {tableReady
                  ? latestImportLabel ?? "ยังไม่เคยอัปโหลดข้อมูล"
                  : "ไม่สามารถตรวจสอบได้"}
              </strong>
            </div>
          </div>
          <div className="counter">
            <strong>{tableReady ? total : "—"}</strong>
            <span>ข้อมูลในระบบ</span>
          </div>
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
