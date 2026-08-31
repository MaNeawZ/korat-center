import Link from "next/link";
import { EmployeeDataTable } from "@/app/employee-data-table";
import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { getEmployees } from "@/lib/employees";
import { isWorkspaceUser } from "@/lib/access";
import { requirePageAccess } from "@/lib/page-access";
type Props = { searchParams: Promise<{ success?: string; error?: string }> };
export const dynamic = "force-dynamic";
export default async function Employees({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "employees");
  const params = await searchParams,
    employees = (await getEmployees()).filter(
      (item) => item.status === "active",
    );
  const positionGroups = Array.from(
    employees.reduce((groups, employee) => {
      const position = employee.position_name.trim() || "ไม่ระบุตำแหน่ง";
      const key = position.toLocaleLowerCase("th");
      const group = groups.get(key) ?? { position, employees: [] };
      group.employees.push(employee);
      groups.set(key, group);
      return groups;
    }, new Map<string, { position: string; employees: typeof employees }>()),
  )
    .map(([, group]) => ({
      ...group,
      employees: group.employees.sort((a, b) =>
        `${a.first_name} ${a.last_name}`.localeCompare(
          `${b.first_name} ${b.last_name}`,
          "th",
        ),
      ),
    }))
    .sort((a, b) =>
      a.position.localeCompare(b.position, "th", { numeric: true }),
    );
  return (
    <main className="shell">
      <Notification success={params.success} error={params.error} />
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">EMPLOYEE DIRECTORY</p>
          <h1>ข้อมูลพนักงาน</h1>
          <p className="subtitle">
            ค้นหาและเรียงลำดับข้อมูลพนักงานที่ยังปฏิบัติงานอยู่
          </p>
        </div>
        <div className="employee-header-actions">
          {(actor.role === "center_head" ||
            isWorkspaceUser(actor.username)) && (
            <Link className="button primary" href="/dashboard/employees/new">
              + เพิ่มพนักงาน
            </Link>
          )}
          <div className="counter">
            <strong>{employees.length}</strong>
            <span>พนักงานปัจจุบัน</span>
          </div>
        </div>
      </header>
      <section
        className="position-summary-section"
        aria-labelledby="position-summary-title"
      >
        <div className="history-heading">
          <div>
            <p className="eyebrow">POSITION OVERVIEW</p>
            <h2 id="position-summary-title">พนักงานแยกตามตำแหน่ง</h2>
          </div>
          <span>{positionGroups.length} ตำแหน่ง</span>
        </div>
        <div className="position-summary-grid">
          {positionGroups.map((group) => (
            <article className="position-summary-card" key={group.position}>
              <header>
                <h3>{group.position}</h3>
                <strong>{group.employees.length} คน</strong>
              </header>
              <ul>
                {group.employees.map((employee) => (
                  <li key={employee.id}>
                    <span className="position-member-avatar">
                      {employee.first_name.charAt(0)}
                    </span>
                    <span>
                      <b>
                        {employee.first_name} {employee.last_name}
                      </b>
                      <small>
                        {employee.nick_name
                          ? `${employee.id} · ${employee.nick_name}`
                          : employee.id}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
      <EmployeeDataTable
        employees={employees}
        canEdit={
          actor.role === "center_head" || isWorkspaceUser(actor.username)
        }
        showStatusFilter={false}
      />
    </main>
  );
}
