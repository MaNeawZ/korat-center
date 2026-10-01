import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getEmployees } from "@/lib/employees";
import { getBlackRoomRecords } from "@/lib/black-room-data";
import { BlackRoomManager } from "./black-room-manager";

export const dynamic = "force-dynamic";

export default async function BlackRoomPage() {
  const actor = await requireUser();
  await requirePageAccess(actor, "black_room");
  const [employees, result] = await Promise.all([getEmployees(), getBlackRoomRecords()]);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", year: "numeric",
    month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return (
    <main className="shell">
      <header className="dashboard-hero">
        <div><p className="eyebrow">EMPLOYEE CONVERSATIONS</p><h1>ห้องดำ</h1>
          <p className="subtitle">บันทึกการสอบถาม การเตือน และติดตามข้อตกลงกับพนักงาน</p></div>
        <div className="counter"><strong>{result.available ? result.records.length : "—"}</strong><span>บันทึกการพูดคุย</span></div>
      </header>
      {!result.available ? <section className="panel empty-state" role="alert">
        <b>ยังไม่สามารถโหลดบันทึกได้</b><p>กรุณาลองอีกครั้ง หรือติดต่อผู้ดูแลระบบ</p>
      </section> : <BlackRoomManager records={result.records} employees={employees} actorName={actor.name}
        today={`${part("year")}-${part("month")}-${part("day")}`} time={`${part("hour")}:${part("minute")}`} />}
    </main>
  );
}
