import { Suspense, type ComponentProps } from "react";
import { LeaveDashboardFilters } from "@/app/leave-dashboard-filters";
import { requireUser } from "@/lib/auth";
import { requirePageAccess } from "@/lib/page-access";
import {
  getLeaveDashboardOptions,
  getLeaveDashboardRecords,
  normalizeLeaveType,
} from "@/lib/leave-dashboard";
import { getEmployeeNames } from "@/lib/employees";
import {
  getLeaveEmployeeId,
  getLeaveEmployeeNames,
} from "@/lib/leave-employee-identity";

type Props = {
  searchParams: Promise<{
    mode?: string;
    month?: string;
    date?: string;
    employee?: string;
    leave_type?: string;
    threshold?: string;
  }>;
};

export const dynamic = "force-dynamic";

function bangkokToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export default async function LeaveDashboard({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "leave_dashboard");

  const params = await searchParams;
  const today = bangkokToday();
  const mode = params.mode === "day" ? "day" : "month";
  const month = /^\d{4}-\d{2}$/.test(params.month ?? "")
    ? params.month!
    : today.slice(0, 7);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? "")
    ? params.date!
    : today;
  const thresholdValue = Number(params.threshold ?? 4);
  const threshold =
    Number.isInteger(thresholdValue) && thresholdValue >= 0
      ? Math.min(thresholdValue, 365)
      : 4;
  const startDate = mode === "day" ? date : `${month}-01`;
  const lastDay = new Date(
    Number(month.slice(0, 4)),
    Number(month.slice(5, 7)),
    0,
  ).getDate();
  const endDate =
    mode === "day" ? date : `${month}-${String(lastDay).padStart(2, "0")}`;

  const names = getEmployeeNames().then(getLeaveEmployeeNames);
  const filters = {
    startDate,
    endDate,
    employeeId: params.employee || undefined,
    leaveTypeCode: params.leave_type || undefined,
  };
  const periodLabel =
    mode === "day"
      ? new Intl.DateTimeFormat("th-TH", { dateStyle: "long" }).format(
          new Date(`${date}T00:00:00+07:00`),
        )
      : new Intl.DateTimeFormat("th-TH", {
          month: "long",
          year: "numeric",
        }).format(new Date(`${month}-01T00:00:00+07:00`));

  return (
    <main className="shell">
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">LEAVE ANALYTICS</p>
          <h1>ภาพรวมการลา</h1>
          <p className="subtitle">สรุปข้อมูลการลา {periodLabel}</p>
        </div>
      </header>
      <Suspense fallback={<div className="panel route-loading" role="status">กำลังโหลดตัวกรอง…</div>}>
        <FilterOptions
          names={names}
          mode={mode}
          month={month}
          date={date}
          employeeId={params.employee ? getLeaveEmployeeId(params.employee) : ""}
          leaveTypeCode={params.leave_type ?? ""}
          threshold={threshold}
        />
      </Suspense>
      <Suspense fallback={<div className="panel route-placeholder" role="status">กำลังสรุปข้อมูลการลา…</div>}>
        <LeaveSummary names={names} filters={filters} threshold={threshold} />
      </Suspense>
    </main>
  );
}

type Names = { names: Promise<Map<string, string>> };

async function FilterOptions({ names, ...props }: Names &
  Omit<ComponentProps<typeof LeaveDashboardFilters>, "employees" | "leaveTypes">) {
  const [employeeNames, options] = await Promise.all([names, getLeaveDashboardOptions()]);
  const employeeOptions = options.employees.map((id) => ({
    value: id,
    label: `${id} — ${employeeNames.get(id) ?? "ไม่พบชื่อพนักงาน"}`,
  }));
  const leaveTypeOptions = options.leaveTypes.map((type) => ({
    value: type.code,
    label: type.name,
  }));

  return <LeaveDashboardFilters key={props.mode} {...props} employees={employeeOptions} leaveTypes={leaveTypeOptions} />;
}

async function LeaveSummary({ names, filters, threshold }: Names & {
  filters: Parameters<typeof getLeaveDashboardRecords>[0];
  threshold: number;
}) {
  const [employeeNames, records] = await Promise.all([names, getLeaveDashboardRecords(filters)]);
  const typeMap = new Map<
    string,
    { code: string; name: string; count: number; leaveUnits: number }
  >();
  const employeeMap = new Map<
    string,
    { id: string; count: number; leaveUnits: number }
  >();
  let leaveUnits = 0;
  for (const record of records) {
    const units = Number(record.count_leave);
    const normalizedType = normalizeLeaveType(
      record.leave_type_code,
      record.leave_type_name,
    );
    leaveUnits += units;
    const type = typeMap.get(normalizedType.code) ?? {
      code: normalizedType.code,
      name: normalizedType.name,
      count: 0,
      leaveUnits: 0,
    };
    type.count += 1;
    type.leaveUnits += units;
    typeMap.set(normalizedType.code, type);
    const employee = employeeMap.get(record.employee_id) ?? {
      id: record.employee_id,
      count: 0,
      leaveUnits: 0,
    };
    employee.count += 1;
    employee.leaveUnits += units;
    employeeMap.set(record.employee_id, employee);
  }
  const typeSummary = [...typeMap.values()].sort((a, b) => b.count - a.count);
  const frequentEmployees = [...employeeMap.values()]
    .filter((employee) => employee.count > threshold)
    .sort((a, b) => b.count - a.count);

  return (
    <>
      <section className="leave-metrics">
        <article className="panel">
          <span>รายการลาทั้งหมด</span>
          <strong>{records.length.toLocaleString("th-TH")}</strong>
          <small>ครั้ง</small>
        </article>
        <article className="panel">
          <span>จำนวนการลา</span>
          <strong>
            {leaveUnits.toLocaleString("th-TH", { maximumFractionDigits: 2 })}
          </strong>
          <small>วัน/หน่วยลา</small>
        </article>
        <article className="panel">
          <span>พนักงานที่ลา</span>
          <strong>{employeeMap.size.toLocaleString("th-TH")}</strong>
          <small>คน</small>
        </article>
        <article className="panel">
          <span>ประเภทการลา</span>
          <strong>{typeMap.size.toLocaleString("th-TH")}</strong>
          <small>ประเภท</small>
        </article>
      </section>
      <section className="leave-dashboard-grid">
        <article className="panel">
          <div className="history-heading">
            <div>
              <p className="eyebrow">BREAKDOWN</p>
              <h2>สัดส่วนประเภทการลา</h2>
            </div>
          </div>
          {typeSummary.length ? (
            <div className="leave-type-list">
              {typeSummary.map((type) => {
                const percentage = records.length
                  ? (type.count / records.length) * 100
                  : 0;
                return (
                  <div className="leave-type-row" key={type.code}>
                    <div>
                      <strong>{type.name}</strong>
                      <span>
                        {type.count} ครั้ง ·{" "}
                        {type.leaveUnits.toLocaleString("th-TH", {
                          maximumFractionDigits: 2,
                        })}{" "}
                        วัน
                      </span>
                    </div>
                    <b>{percentage.toFixed(1)}%</b>
                    <div className="leave-bar">
                      <i style={{ width: `${percentage}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <b>ไม่พบข้อมูลการลา</b>
              <p>ลองเปลี่ยนตัวกรองแล้วแสดงผลอีกครั้ง</p>
            </div>
          )}
        </article>
        <article className="panel">
          <div className="history-heading">
            <div>
              <p className="eyebrow">FREQUENCY</p>
              <h2>พนักงานที่ลาเกิน {threshold} ครั้ง</h2>
            </div>
            <span>{frequentEmployees.length} คน</span>
          </div>
          {frequentEmployees.length ? (
            <div className="leave-employee-list">
              {frequentEmployees.map((employee) => (
                <div key={employee.id}>
                  <span>
                    <strong>
                      {employeeNames.get(employee.id) ?? "ไม่พบชื่อพนักงาน"}
                    </strong>
                    <small>{employee.id}</small>
                  </span>
                  <b>{employee.count} ครั้ง</b>
                  <em>
                    {employee.leaveUnits.toLocaleString("th-TH", {
                      maximumFractionDigits: 2,
                    })}{" "}
                    วัน
                  </em>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <b>ไม่มีพนักงานเกินเกณฑ์</b>
              <p>ไม่มีผู้ลาเกิน {threshold} ครั้งในช่วงที่เลือก</p>
            </div>
          )}
        </article>
      </section>
    </>
  );
}
