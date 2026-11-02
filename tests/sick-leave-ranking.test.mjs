import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadLeaveModule } from "./helpers/leave-modules.mjs";

function fixture(rows, fail = false, employees = [{ id: "A", first_name: "Test", last_name: "Employee" }]) {
  const requests = [];
  const db = createClient("https://test.supabase.co", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input) => {
      const url = new URL(input);
      requests.push(url);
      if (fail) return Response.json({ message: "Unavailable" }, { status: 400 });
      if (url.pathname.endsWith("app_employees"))
        return Response.json(employees.filter((employee) =>
          url.searchParams.get("id").slice(4, -1).split(",").includes(employee.id)));
      assert.equal(url.searchParams.get("select"), "employee_id,count_leave");
      assert.equal(url.searchParams.get("order"), "id.asc");
      assert.equal(url.searchParams.get("leave_type_name"), "like.ลาป่วย%");
      const bounds = url.searchParams.getAll("attendance_date");
      const start = bounds.find((v) => v.startsWith("gte.")).slice(4);
      const end = bounds.find((v) => v.startsWith("lt.")).slice(3);
      const matched = rows.filter((r) => r.attendance_date >= start && r.attendance_date < end && r.leave_type_name.startsWith("ลาป่วย"));
      const offset = Number(url.searchParams.get("offset"));
      const limit = Number(url.searchParams.get("limit"));
      return Response.json(matched.slice(offset, offset + limit));
    } },
  });
  return { ...loadLeaveModule("sick-leave-ranking", db), requests };
}

const row = (employee_id, count_leave, attendance_date = "2026-01-01", leave_type_name = "ลาป่วย") =>
  ({ employee_id, count_leave, attendance_date, leave_type_name });

test("combines confirmed old and JV codes before ranking and resolves the current employee name", async () => {
  const f = fixture([
    row("68633", 27), row("OLS768633", 2.5), row("OTHER68633", 1),
  ], false, [{ id: "OLS768633", first_name: "Current", last_name: "Employee" }]);
  const result = await f.getSickLeaveRankings(2026);
  assert.equal(result.byDays.length, 2);
  assert.equal(result.byDays[0].employeeId, "OLS768633");
  assert.equal(result.byDays[0].days, 29.5);
  assert.equal(result.byDays[0].count, 2);
  assert.equal(result.byCount[0].employeeId, "OLS768633");
  assert.equal(result.names.get("OLS768633"), "Current Employee");
});

test("looks up the current name when leave records only contain the old code", async () => {
  const result = await fixture([row("68633", 27)], false, [
    { id: "OLS768633", first_name: "Current", last_name: "Employee" },
  ]).getSickLeaveRankings(2026);
  assert.equal(result.byDays[0].employeeId, "OLS768633");
  assert.equal(result.names.get("OLS768633"), "Current Employee");
});

test("filters sick leave to the selected calendar year and ranks days separately from frequency", async () => {
  const f = fixture([
    row("A", "2.50"), row("A", "0.25", "2026-12-31", "ลาป่วย(มีใบรับรองแพทย์)"),
    row("B", "0.1"), row("B", "0.2"), row("B", "0.3"),
    row("C", 99, "2025-12-31"), row("C", 99, "2027-01-01"),
    row("C", 99, "2026-02-01", "ลากิจ"),
  ]);
  const result = await f.getSickLeaveRankings(2026);
  assert.equal(result.byDays.length, 2);
  assert.equal(result.byDays[0].employeeId, "A");
  assert.equal(result.byDays[0].days, 2.75);
  assert.equal(result.byCount[0].employeeId, "B");
  assert.equal(result.byCount[0].count, 3);
  assert.equal(result.byCount[0].days, 0.6);
  assert.equal(result.names.get("A"), "Test Employee");
});

test("reads all pages before limiting each ranking to ten and breaks ties consistently", async () => {
  const rows = Array.from({ length: 1000 }, () => row("A", 0.01));
  rows.push(row("Z", 20));
  for (let i = 12; i >= 1; i--) rows.push(row(`E${i}`, 1));
  const f = fixture(rows);
  const result = await f.getSickLeaveRankings(2026);
  assert.equal(result.byDays.length, 10);
  assert.equal(result.byCount.length, 10);
  assert.equal(result.byDays[0].employeeId, "Z");
  assert.equal(result.byCount[0].employeeId, "A");
  assert.equal(result.byCount[0].count, 1000);
  assert.equal(result.byCount[0].days, 10);
  assert.equal(result.byDays[2].employeeId, "E1");
  assert.equal(result.byDays[3].employeeId, "E2");
  assert.equal(f.requests.filter((url) => url.pathname.endsWith("app_leave_records")).length, 2);
});

test("handles empty years and rejects invalid years and database errors", async () => {
  const f = fixture([]);
  const result = await f.getSickLeaveRankings(2024);
  assert.equal(result.byDays.length, 0);
  assert.equal(result.byCount.length, 0);
  assert.equal(f.requests.length, 1);
  await assert.rejects(() => f.getSickLeaveRankings(2026.5));
  await assert.rejects(() => fixture([], true).getSickLeaveRankings(2026));
  assert.equal(f.resolveSickLeaveYear("2024"), 2024);
  const currentYear = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", year: "numeric" }).format(new Date()));
  for (const value of [undefined, "", "invalid", "2026.5", ["2025", "2026"], "9999"])
    assert.equal(f.resolveSickLeaveYear(value), currentYear);
});
