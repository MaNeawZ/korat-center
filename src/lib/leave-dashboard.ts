import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase";
import {
  getLeaveEmployeeCodes,
  getLeaveEmployeeId,
} from "@/lib/leave-employee-identity";

export type LeaveDashboardRecord = {
  employee_id: string;
  attendance_date: string;
  count_leave: number;
  leave_type_code: string;
  leave_type_name: string;
};

export type LeaveDashboardFilters = {
  startDate: string;
  endDate: string;
  employeeId?: string;
  leaveTypeCode?: string;
};

export function normalizeLeaveType(code: string, name: string) {
  if (
    name.trim() === "ลาพักร้อน" ||
    name.trim() === "ลาพักร้อน(ไม่แจ้งล่วงหน้า)"
  )
    return { code: "vacation", name: "ลาพักร้อน" };
  return { code: `type:${code}`, name };
}

export type EmployeeLeaveRecord = LeaveDashboardRecord & {
  reference: string;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  description: string | null;
};

async function fetchPages(
  filters: LeaveDashboardFilters,
): Promise<LeaveDashboardRecord[]> {
  const rows: LeaveDashboardRecord[] = [];
  const pageSize = 1000;

  for (let from = 0; ; from += pageSize) {
    let query = getSupabaseAdmin()
      .from("app_leave_records")
      .select(
        "employee_id,attendance_date,count_leave,leave_type_code,leave_type_name",
      )
      .order("attendance_date", { ascending: false })
      .order("id")
      .range(from, from + pageSize - 1)
      .gte("attendance_date", filters.startDate)
      .lte("attendance_date", filters.endDate);
    if (filters.employeeId)
      query = query.in("employee_id", getLeaveEmployeeCodes(filters.employeeId));
    const { data, error } = await query;
    if (error) throw error;
    const page = (data ?? []) as LeaveDashboardRecord[];
    rows.push(...page.map((row) => ({
      ...row,
      employee_id: getLeaveEmployeeId(row.employee_id),
    })));
    if (page.length < pageSize) break;
  }
  return rows;
}

export async function getLeaveDashboardRecords(filters: LeaveDashboardFilters) {
  const rows = await fetchPages(filters);
  if (!filters.leaveTypeCode) return rows;
  return rows.filter(
    (row) =>
      normalizeLeaveType(row.leave_type_code, row.leave_type_name).code ===
      filters.leaveTypeCode,
  );
}

export async function getLeaveDashboardOptions() {
  const ids = new Set<string>();
  const types = new Map<string, ReturnType<typeof normalizeLeaveType>>();
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await getSupabaseAdmin().from("app_leave_records")
      .select("employee_id,leave_type_code,leave_type_name")
      .order("attendance_date", { ascending: false }).order("id")
      .range(from, from + pageSize - 1);
    if (error) throw error;
    for (const row of data ?? []) {
      ids.add(getLeaveEmployeeId(row.employee_id));
      const type = normalizeLeaveType(row.leave_type_code, row.leave_type_name);
      types.set(type.code, type);
    }
    if (!data || data.length < pageSize) break;
  }
  const employees = [...ids].sort(new Intl.Collator("th", { numeric: true }).compare);
  const leaveTypes = [...types.values()].sort((a, b) => a.name.localeCompare(b.name, "th"));
  return { employees, leaveTypes };
}

export async function getEmployeeLeaveRecords(employeeId: string) {
  const rows: EmployeeLeaveRecord[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await getSupabaseAdmin()
      .from("app_leave_records")
      .select(
        "employee_id,reference,attendance_date,start_date,end_date,start_time,end_time,count_leave,leave_type_code,leave_type_name,description",
      )
      .in("employee_id", getLeaveEmployeeCodes(employeeId))
      .order("attendance_date", { ascending: false })
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as EmployeeLeaveRecord[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}
