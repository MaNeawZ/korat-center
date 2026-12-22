import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadLeaveModule } from "./helpers/leave-modules.mjs";

test("CSV import preserves multiline notes, checks headers and counts invalid and repeated references", () => {
  const { prepareLeaveRecords, leaveRecordHeaders } = loadLeaveModule("leave-records");
  const row = '1,E1,REF,2026-12-21,2026-12-21,2026-12-21,,,1,S,Sick,"line 1, ""note""\nline 2",,';
  const csv = "\uFEFF" + [leaveRecordHeaders.join(","), row, "", row, row.replace("REF", "")].join("\r\n");
  const result = prepareLeaveRecords(csv, 11);
  assert.equal(result.invalid, 1);
  assert.equal(result.duplicatesInFile, 1);
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].description, 'line 1, "note"\nline 2');
  assert.equal(result.records[0].imported_by, 11);
  assert.throws(() => prepareLeaveRecords("id,employee_id", 11), /reference/);
});

test("large imports count only inserted rows and wait for outstanding requests on failure", async () => {
  const saved = new Set(["0"]);
  let active = 0, peak = 0, fail = false;
  const db = createClient("https://test.supabase.co", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (_, init) => {
      const rows = JSON.parse(init.body);
      if (fail && rows[0].reference === "0") return Response.json({ message: "failed" }, { status: 400 });
      peak = Math.max(++active, peak);
      await new Promise(resolve => setTimeout(resolve, 5));
      active--;
      const before = saved.size;
      for (const row of rows) saved.add(row.reference);
      return new Response(null, { status: 201, headers: { "content-range": "*/" + (saved.size - before) } });
    } },
  });
  const { importLeaveRecords } = loadLeaveModule("leave-records", db);
  const rows = Array.from({ length: 3201 }, (_, i) => ({ reference: String(i) }));
  assert.equal(await importLeaveRecords(rows), 3200);
  assert.equal(await importLeaveRecords(rows), 0);
  assert.ok(peak > 1 && peak <= 3);
  fail = true;
  await assert.rejects(importLeaveRecords(rows));
  assert.equal(active, 0);
});
