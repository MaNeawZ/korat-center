import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase";
import {
  getLeaveEmployeeCodes,
  getLeaveEmployeeId,
  getLeaveEmployeeNames,
} from "@/lib/leave-employee-identity";

export function resolveSickLeaveYear(value: string | string[] | undefined) {
  const currentYear = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok", year: "numeric",
  }).format(new Date()));
  return typeof value === "string" && /^\d{4}$/.test(value) &&
    Number(value) >= 1900 && Number(value) <= 9998
    ? Number(value) : currentYear;
}

export type SickLeaveRank = {
  employeeId: string;
  days: number;
  count: number;
};

export async function getSickLeaveRankings(year: number) {
  if (!Number.isInteger(year) || year < 1900 || year > 9998)
    throw new Error("ปีไม่ถูกต้อง");

  const totals = new Map<string, SickLeaveRank>();
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await getSupabaseAdmin()
      .from("app_leave_records")
      .select("employee_id,count_leave")
      .gte("attendance_date", `${year}-01-01`)
      .lt("attendance_date", `${year + 1}-01-01`)
      .like("leave_type_name", "ลาป่วย%")
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const rows = data ?? [];
    for (const row of rows) {
      const employeeId = getLeaveEmployeeId(row.employee_id);
      const total = totals.get(employeeId) ?? {
        employeeId, days: 0, count: 0,
      };
      // Store hundredths while accumulating fractional leave days.
      total.days += Math.round(Number(row.count_leave) * 100);
      total.count += 1;
      totals.set(employeeId, total);
    }
    if (rows.length < pageSize) break;
  }
  const employees = [...totals.values()].map((row) => ({ ...row, days: row.days / 100 }));
  const byId = (a: SickLeaveRank, b: SickLeaveRank) =>
    a.employeeId.localeCompare(b.employeeId, "th", { numeric: true });
  const byDays = [...employees].sort((a, b) => b.days - a.days || b.count - a.count || byId(a, b)).slice(0, 10);
  const byCount = [...employees].sort((a, b) => b.count - a.count || b.days - a.days || byId(a, b)).slice(0, 10);
  const ids = [...new Set([...byDays, ...byCount].flatMap((row) => getLeaveEmployeeCodes(row.employeeId)))];
  let names = new Map<string, string>();
  if (ids.length) {
    const { data, error } = await getSupabaseAdmin()
      .from("app_employees")
      .select("id,first_name,last_name")
      .in("id", ids);
    if (error) throw error;
    names = getLeaveEmployeeNames(data ?? []);
  }
  return { byDays, byCount, names };
}
