import { FilterForm, PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import { getEmployee } from "@/lib/employees";
import { getLeaveEmployeeCodes } from "@/lib/leave-employee-identity";
import {
  getEmployeeLeaveRecords,
  normalizeLeaveType,
} from "@/lib/leave-dashboard";

type Props = {
  searchParams: Promise<{ employee_code?: string; leave_type?: string }>;
};
export const dynamic = "force-dynamic";

const thaiMonths = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
] as const;

function formatDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return `${day} ${thaiMonths[month - 1]} ${year + 543}`;
}

function formatMonth(value: string) {
  const [year, month] = value.split("-").map(Number);
  return `${thaiMonths[month - 1]} ${year + 543}`;
}

function leaveUnits(value: number) {
  return Number(value).toLocaleString("th-TH", { maximumFractionDigits: 2 });
}

export default async function EmployeeLeaveHistory({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "employee_leave_history");

  const params = await searchParams;
  const employeeCode = (params.employee_code ?? "").trim();
  const [employee, allRecords] = employeeCode
    ? await Promise.all([
        Promise.all(getLeaveEmployeeCodes(employeeCode).map(getEmployee)).then(
          (employees) => employees.find((employee) => employee !== null) ?? null,
        ),
        getEmployeeLeaveRecords(employeeCode),
      ])
    : [null, []];
  const leaveTypes = [
    ...new Map(
      allRecords.map((record) => {
        const type = normalizeLeaveType(
          record.leave_type_code,
          record.leave_type_name,
        );
        return [type.code, type];
      }),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name, "th"));
  const selectedLeaveType = leaveTypes.some(
    (type) => type.code === params.leave_type,
  )
    ? params.leave_type!
    : "";
  const records = selectedLeaveType
    ? allRecords.filter(
        (record) =>
          normalizeLeaveType(record.leave_type_code, record.leave_type_name)
            .code === selectedLeaveType,
      )
    : allRecords;

  const totalUnits = records.reduce(
    (total, record) => total + Number(record.count_leave),
    0,
  );
  const typeCount = new Set(
    records.map(
      (record) =>
        normalizeLeaveType(record.leave_type_code, record.leave_type_name).code,
    ),
  ).size;
  const monthCount = new Set(
    records.map((record) => record.attendance_date.slice(0, 7)),
  ).size;
  const summaries = new Map<
    string,
    {
      month: string;
      typeCode: string;
      typeName: string;
      count: number;
      units: number;
    }
  >();
  for (const record of records) {
    const month = record.attendance_date.slice(0, 7);
    const normalizedType = normalizeLeaveType(
      record.leave_type_code,
      record.leave_type_name,
    );
    const key = `${month}:${normalizedType.code}`;
    const summary = summaries.get(key) ?? {
      month,
      typeCode: normalizedType.code,
      typeName: normalizedType.name,
      count: 0,
      units: 0,
    };
    summary.count += 1;
    summary.units += Number(record.count_leave);
    summaries.set(key, summary);
  }
  const monthlyTypes = [...summaries.values()].sort(
    (a, b) =>
      b.month.localeCompare(a.month) ||
      b.count - a.count ||
      a.typeName.localeCompare(b.typeName, "th"),
  );
  const employeeName = employee
    ? `${employee.first_name} ${employee.last_name}${employee.nick_name ? ` (${employee.nick_name})` : ""}`
    : null;

  return (
    <main className="shell">
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">EMPLOYEE LEAVE PROFILE</p>
          <h1>ประวัติการลารายคน</h1>
          <p className="subtitle">
            ค้นหาด้วยรหัสพนักงานเพื่อดูจำนวนครั้ง วันลา ประเภท และเหตุผล
          </p>
        </div>
      </header>
      <FilterForm className="employee-leave-search panel">
        <label>
          รหัสพนักงาน
          <input
            name="employee_code"
            required
            defaultValue={employeeCode}
            placeholder="เช่น 66411"
          />
        </label>
        <label>
          ประเภทการลา
          <select
            name="leave_type"
            defaultValue={selectedLeaveType}
            disabled={!employeeCode || leaveTypes.length === 0}
          >
            <option value="">ทุกประเภท</option>
            {leaveTypes.map((type) => (
              <option key={type.code} value={type.code}>
                {type.name}
              </option>
            ))}
          </select>
        </label>
        <PendingButton className="button primary" pendingLabel="กำลังโหลด…">
          ค้นหา
        </PendingButton>
        <Link
          className="button secondary"
          href="/dashboard/leave-records/employee"
        >
          ล้างค่า
        </Link>
      </FilterForm>

      {!employeeCode ? (
        <section className="panel empty-state employee-leave-empty">
          <b>กรอกรหัสพนักงานเพื่อเริ่มค้นหา</b>
          <p>ระบบจะแสดงประวัติการลาทั้งหมดของพนักงานคนนั้น</p>
        </section>
      ) : (
        <>
          <section className="employee-leave-profile panel">
            <div>
              <span className="eyebrow">EMPLOYEE</span>
              <h2>{employeeName ?? "ไม่พบชื่อในข้อมูลพนักงาน"}</h2>
              <p>รหัสพนักงาน {employeeCode}</p>
              {selectedLeaveType && (
                <p>
                  กำลังแสดง:{" "}
                  {
                    leaveTypes.find((type) => type.code === selectedLeaveType)
                      ?.name
                  }
                </p>
              )}
            </div>
            {!employee && records.length > 0 && (
              <span className="center-badge">พบเฉพาะข้อมูลการลา</span>
            )}
          </section>
          <section className="leave-metrics">
            <article className="panel">
              <span>ลาทั้งหมด</span>
              <strong>{records.length.toLocaleString("th-TH")}</strong>
              <small>ครั้ง</small>
            </article>
            <article className="panel">
              <span>จำนวนวันลารวม</span>
              <strong>{leaveUnits(totalUnits)}</strong>
              <small>วัน/หน่วยลา</small>
            </article>
            <article className="panel">
              <span>ประเภทการลา</span>
              <strong>{typeCount.toLocaleString("th-TH")}</strong>
              <small>ประเภท</small>
            </article>
            <article className="panel">
              <span>เดือนที่มีการลา</span>
              <strong>{monthCount.toLocaleString("th-TH")}</strong>
              <small>เดือน</small>
            </article>
          </section>

          <section className="panel employee-leave-section">
            <div className="history-heading">
              <div>
                <p className="eyebrow">MONTHLY BREAKDOWN</p>
                <h2>สรุปรายเดือนและประเภท</h2>
              </div>
              <span>{monthlyTypes.length} รายการ</span>
            </div>
            <div className="data-table-scroll">
              <table className="employee-table employee-leave-summary-table">
                <thead>
                  <tr>
                    <th>เดือน</th>
                    <th>ประเภทการลา</th>
                    <th>จำนวนครั้ง</th>
                    <th>จำนวนวัน</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyTypes.length ? (
                    monthlyTypes.map((summary) => (
                      <tr key={`${summary.month}-${summary.typeCode}`}>
                        <td>
                          <strong>{formatMonth(summary.month)}</strong>
                        </td>
                        <td>{summary.typeName}</td>
                        <td>{summary.count.toLocaleString("th-TH")}</td>
                        <td>{leaveUnits(summary.units)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="table-empty" colSpan={4}>
                        ไม่พบข้อมูลการลา
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="employee-leave-details">
            <div className="history-heading">
              <div>
                <p className="eyebrow">LEAVE DETAILS</p>
                <h2>รายละเอียดการลาแต่ละครั้ง</h2>
              </div>
              <span>{records.length} ครั้ง</span>
            </div>
            {records.length ? (
              records.map((record) => (
                <article
                  className="panel employee-leave-card"
                  key={record.reference}
                >
                  <div className="employee-leave-card-head">
                    <div>
                      <span className="role">
                        {
                          normalizeLeaveType(
                            record.leave_type_code,
                            record.leave_type_name,
                          ).name
                        }
                      </span>
                      <h3>{formatDate(record.attendance_date)}</h3>
                      <small>{record.reference}</small>
                    </div>
                    <strong>{leaveUnits(record.count_leave)} วัน</strong>
                  </div>
                  <dl>
                    <div>
                      <dt>ช่วงวันที่ลา</dt>
                      <dd>
                        {formatDate(record.start_date)} –{" "}
                        {formatDate(record.end_date)}
                      </dd>
                    </div>
                    <div>
                      <dt>เวลา</dt>
                      <dd>
                        {record.start_time?.slice(0, 5) || "—"} –{" "}
                        {record.end_time?.slice(0, 5) || "—"}
                      </dd>
                    </div>
                  </dl>
                  <div className="employee-leave-reason">
                    <small>เหตุผลการลา</small>
                    <p>{record.description || "ไม่ได้ระบุเหตุผล"}</p>
                  </div>
                </article>
              ))
            ) : (
              <div className="panel empty-state">
                <b>ไม่พบประวัติการลา</b>
                <p>รหัสพนักงานนี้ยังไม่มีข้อมูลใน app_leave_records</p>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
