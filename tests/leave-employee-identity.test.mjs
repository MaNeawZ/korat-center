import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadLeaveModule } from "./helpers/leave-modules.mjs";

const identity = loadLeaveModule("leave-employee-identity");

test("only links confirmed codes and prefers the current employee name", () => {
  for (const code of ["68633", "OLS768633", " 68633 "]) {
    assert.equal(identity.getLeaveEmployeeId(code), "OLS768633");
    assert.deepEqual([...identity.getLeaveEmployeeCodes(code)], ["OLS768633", "68633"]);
  }
  for (const code of ["768633", "OTHER68633", "OLS766411", "66411"])
    assert.equal(identity.getLeaveEmployeeId(code), code);
  const oldEmployee = { id: "68633", first_name: "Old", last_name: "Name" };
  const currentEmployee = { id: "OLS768633", first_name: "Current", last_name: "Name" };
  for (const employees of [[oldEmployee, currentEmployee], [currentEmployee, oldEmployee]])
    assert.equal(identity.getLeaveEmployeeNames(employees).get("OLS768633"), "Current Name");
  assert.equal(identity.getLeaveEmployeeNames([oldEmployee]).get("OLS768633"), "Old Name");
});

function fixture(rows) {
  const requests = [];
  const db = createClient("https://test.supabase.co", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input) => {
      const url = new URL(input);
      requests.push(url);
      let matched = rows;
      const employeeFilter = url.searchParams.get("employee_id");
      if (employeeFilter) {
        assert.ok(employeeFilter.startsWith("in.("));
        const ids = employeeFilter.slice(4, -1).split(",");
        matched = matched.filter((row) => ids.includes(row.employee_id));
      }
      for (const dateFilter of url.searchParams.getAll("attendance_date")) {
        const date = dateFilter.slice(4);
        if (dateFilter.startsWith("gte.")) matched = matched.filter((row) => row.attendance_date >= date);
        if (dateFilter.startsWith("lte.")) matched = matched.filter((row) => row.attendance_date <= date);
      }
      const offset = Number(url.searchParams.get("offset"));
      const limit = Number(url.searchParams.get("limit"));
      return Response.json(matched.slice(offset, offset + limit));
    } },
  });
  return { ...loadLeaveModule("leave-dashboard", db), requests };
}

const row = (employee_id, reference, attendance_date = "2026-01-01", leave_type_name = "ลาป่วย") =>
  ({ employee_id, reference, attendance_date, leave_type_code: leave_type_name, leave_type_name, count_leave: 1 });

test("either employee code retrieves both histories across all pages without including similar codes", async () => {
  const rows = Array.from({ length: 1000 }, (_, index) => row("68633", `old-${index}`));
  rows.push(row("OLS768633", "new"), row("OTHER68633", "unrelated"));
  for (const code of ["68633", "OLS768633"]) {
    const f = fixture(rows);
    const result = await f.getEmployeeLeaveRecords(code);
    assert.equal(result.length, 1001);
    assert.equal(new Set(result.map((record) => record.reference)).size, 1001);
    assert.ok(result.some((record) => record.reference === "new"));
    assert.ok(!result.some((record) => record.reference === "unrelated"));
    assert.equal(f.requests.length, 2);
  }
});

test("dashboard groups aliases into one option and applies employee, date and leave type filters", async () => {
  const f = fixture([
    row("68633", "old"), row("OLS768633", "new"), row("OTHER68633", "other"),
    row("68633", "last-year", "2025-12-31"),
    row("OLS768633", "vacation", "2026-01-01", "ลาพักร้อน"),
  ]);
  const options = await f.getLeaveDashboardOptions();
  assert.deepEqual([...options.employees].sort(), ["OLS768633", "OTHER68633"].sort());
  for (const employeeId of ["68633", "OLS768633"]) {
    const result = await f.getLeaveDashboardRecords({
      startDate: "2026-01-01", endDate: "2026-12-31", employeeId, leaveTypeCode: "type:ลาป่วย",
    });
    assert.equal(result.length, 2);
    assert.ok(result.every((record) => record.employee_id === "OLS768633"));
  }
  const other = await f.getEmployeeLeaveRecords("OTHER68633");
  assert.equal(other.length, 1);
  assert.equal(other[0].reference, "other");
});
