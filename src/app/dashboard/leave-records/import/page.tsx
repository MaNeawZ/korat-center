import { ImportForm } from "./import-form";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import {
  getLatestLeaveRecordImport,
  getLeaveRecordCount,
} from "@/lib/leave-records";

export const dynamic = "force-dynamic";

function formatLatestImport(value: string | null) {
  if (!value) return null;

  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(new Date(value));
}

export default async function ImportLeaveRecords() {
  const actor = await requireUser();
  await requirePageAccess(actor, "leave_import");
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
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">CSV DATA IMPORT</p>
          <h1>อัปโหลดข้อมูลการลา</h1>
          <p className="subtitle">
            นำเข้ารายการใหม่จากไฟล์ CSV ระบบจะข้ามเลขอ้างอิงที่มีอยู่แล้ว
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
            <strong>{tableReady ? total.toLocaleString("th-TH") : "—"}</strong>
            <span>ข้อมูลในระบบ</span>
          </div>
        </div>
      </header>
      <ImportForm ready={tableReady} />
    </main>
  );
}
