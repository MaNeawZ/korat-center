import { FilterForm, PendingButton } from "@/app/pending-button";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getSickLeaveRankings, resolveSickLeaveYear } from "@/lib/sick-leave-ranking";

export const dynamic = "force-dynamic";

export default async function TopSickLeavePage({ searchParams }: {
  searchParams: Promise<{ year?: string | string[] }>;
}) {
  const actor = await requireUser();
  await requirePageAccess(actor, "top_sick_leave");
  const year = resolveSickLeaveYear((await searchParams).year);
  const { byDays, byCount, names } = await getSickLeaveRankings(year);
  const cards = [
    { key: "days", title: "Top 10 ลาป่วยตามจำนวนวัน", rows: byDays },
    { key: "count", title: "Top 10 ลาป่วยตามจำนวนครั้ง", rows: byCount },
  ];

  return (
    <main className="shell">
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">SICK LEAVE RANKING</p>
          <h1>Top การลาป่วย</h1>
          <p className="subtitle">อันดับการลาป่วยประจำปี พ.ศ. {year + 543} (ค.ศ. {year})</p>
        </div>
      </header>
      <FilterForm className="panel sick-leave-year-filter">
        <label>
          ปีที่ต้องการดู (ค.ศ.)
          <input key={year} name="year" type="number" min="1900" max="9998" step="1" defaultValue={year} required />
        </label>
        <PendingButton className="button primary" pendingLabel="กำลังโหลด…">แสดงผล</PendingButton>
      </FilterForm>
      <p className="subtitle">ข้อมูลวันที่ลา 1 มกราคม – 31 ธันวาคม {year + 543} · นับ 1 รายการลาเป็น 1 ครั้ง</p>
      <section className="leave-dashboard-grid">
        {cards.map((card) => (
          <article className="panel" key={card.key}>
            <div className="history-heading"><h2>{card.title}</h2></div>
            {card.rows.length ? (
              <ol className="sick-leave-ranking">
                {card.rows.map((row, index) => (
                  <li key={row.employeeId}>
                    <b className="sick-leave-rank" aria-label={`อันดับ ${index + 1}`}>{index + 1}</b>
                    <span className="sick-leave-person">
                      <strong>{names.get(row.employeeId) ?? "ไม่พบชื่อพนักงาน"}</strong>
                      <small>{row.employeeId}</small>
                    </span>
                    <span className="sick-leave-value">
                      <strong>{card.key === "days" ? `${row.days.toLocaleString("th-TH", { maximumFractionDigits: 2 })} วัน` : `${row.count.toLocaleString("th-TH")} ครั้ง`}</strong>
                      <small>{card.key === "days" ? `${row.count.toLocaleString("th-TH")} ครั้ง` : `${row.days.toLocaleString("th-TH", { maximumFractionDigits: 2 })} วัน`}</small>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="empty-state"><b>ไม่พบข้อมูลการลาป่วยในปีนี้</b><p>เลือกปีอื่นเพื่อดูข้อมูล</p></div>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}
