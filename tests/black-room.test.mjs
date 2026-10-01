import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { before, beforeEach, after, test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
function load(path, mocks = {}) {
  const { outputText } = ts.transpileModule(read(path), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } });
  const mod = { exports: {} };
  vm.runInNewContext(outputText, { module: mod, exports: mod.exports, Intl, Date,
    require: (name) => mocks[name] ?? require(name) });
  return mod.exports;
}
const db = new PGlite();
let allowed = true, calls = 0, fail = false;
function from(table) {
  assert.ok(["app_black_room_records", "app_employees"].includes(table));
  let mode = "select", columns = "*", payload;
  const filters = [];
  async function run(single) {
    calls++;
    if (fail) return { data: null, error: { code: "failure" } };
    const values = [];
    const bind = (value) => { values.push(value); return `$${values.length}`; };
    let sql = mode === "insert"
      ? `INSERT INTO ${table} (${Object.keys(payload).join(",")}) VALUES (${Object.values(payload).map(bind).join(",")})`
      : mode === "update"
        ? `UPDATE ${table} SET ${Object.entries(payload).map(([key, value]) => `${key}=${bind(value)}`).join(",")}`
        : `SELECT ${columns} FROM ${table}`;
    if (filters.length) sql += ` WHERE ${filters.map(([key, value]) => `${key}=${bind(value)}`).join(" AND ")}`;
    if (mode !== "select") sql += ` RETURNING ${columns}`;
    try { const { rows } = await db.query(sql, values); return { data: single ? rows[0] ?? null : rows, error: null }; }
    catch (error) { return { data: null, error }; }
  }
  const chain = {
    select(value) { columns = value; return chain; },
    insert(value) { mode = "insert"; payload = value; return chain; },
    update(value) { mode = "update"; payload = value; return chain; },
    eq(key, value) { filters.push([key, value]); return chain; },
    single: () => run(true), maybeSingle: () => run(true),
  };
  return chain;
}
const lib = load("src/lib/black-room.ts");
const actions = load("src/app/dashboard/black-room/actions.ts", {
  "@/lib/auth": { requireUser: async () => ({ id: 1, name: "Admin" }) },
  "@/lib/page-access": { hasPageAccess: async (_actor, key) => { assert.equal(key, "black_room"); return allowed; } },
  "@/lib/supabase": { getSupabaseAdmin: () => ({ from }) },
  "@/lib/black-room": lib, "next/cache": { revalidatePath() {} },
});
const input = { employee_id: "E1", meeting_date: "2026-10-01", meeting_time: "09:30", kind: "warning",
  topic: "มาทำงานสาย", conducted_by: "หัวหน้า", details: "สอบถามข้อเท็จจริง", employee_response: "แจ้งสาเหตุ",
  agreement: "ตกลงปรับปรุง", follow_up_date: "2026-10-08", status: "open" };
const get = async (id) => (await db.query("SELECT * FROM app_black_room_records WHERE id=$1", [id])).rows[0];
before(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE app_users(id integer PRIMARY KEY);
    INSERT INTO app_users VALUES(1);
    CREATE TABLE app_employees(id varchar(100) PRIMARY KEY, first_name text, last_name text, position_name text);
    CREATE TABLE app_role_page_permissions(role text, page_key text, can_view boolean, PRIMARY KEY(role,page_key));`);
  await db.exec(read("supabase/migrations/030_black_room.sql"));
  await db.exec(read("supabase/migrations/030_black_room.sql"));
});
beforeEach(async () => {
  allowed = true; calls = 0; fail = false;
  await db.exec("DELETE FROM app_black_room_records; DELETE FROM app_employees; INSERT INTO app_employees VALUES('E1','First','Last','Dev');");
});
after(async () => { await db.close(); });

test("migration defaults to admins and requires explicit permission for heads; browser roles cannot read records", async () => {
  const { rows } = await db.query("SELECT role, can_view FROM app_role_page_permissions WHERE page_key='black_room' ORDER BY role");
  assert.deepEqual(rows, [ { role: "admin", can_view: true }, { role: "center_head", can_view: false },
    { role: "hr", can_view: false }, { role: "normal", can_view: false }, { role: "superadmin", can_view: true } ]);
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`SET ROLE ${role}`);
    try { await assert.rejects(db.query("SELECT * FROM app_black_room_records"), { code: "42501" }); }
    finally { await db.exec("RESET ROLE"); }
  }
});

test("page permissions allow an assigned head and honor revocation before exposing the menu", async () => {
  const catalog = load("src/lib/page-catalog.ts");
  assert.ok(catalog.pageCatalog.some((page) => page.key === "black_room" && page.label === "ห้องดำ"));
  let override = [];
  const { hasPageAccess } = load("src/lib/page-access.ts", {
    "server-only": {}, react: { cache: (fn) => fn },
    "@/lib/access": { isWorkspaceUser: () => false },
    "@/lib/page-catalog": catalog,
    "@/lib/supabase": { getSupabaseAdmin: () => ({ from: (table) => ({ select: () => ({ eq: async () => ({
      data: table === "app_user_page_permissions" ? override : [{ page_key: "black_room", can_view: false }], error: null,
    }) }) }) }) },
  });
  const head = { id: 2, role: "center_head", username: "head" };
  assert.equal(await hasPageAccess(head, "black_room"), false);
  override = [{ page_key: "black_room", can_view: true }];
  assert.equal(await hasPageAccess(head, "black_room"), true);
  override = [{ page_key: "black_room", can_view: false }];
  assert.equal(await hasPageAccess(head, "black_room"), false);
});

test("saves employee snapshots and all conversation fields; updates retain creator and rotate revision", async () => {
  const id = randomUUID();
  assert.equal((await actions.saveBlackRoomRecord({ id, revision: null }, input)).success, true);
  const record = await get(id);
  assert.equal(record.employee_name, "First Last");
  assert.equal(record.employee_position, "Dev");
  assert.equal(record.employee_response, input.employee_response);
  assert.equal(record.agreement, input.agreement);
  assert.equal(record.created_by, 1);
  await db.exec("UPDATE app_employees SET first_name='Changed', position_name='Manager'");
  assert.equal((await actions.saveBlackRoomRecord({ id, revision: record.revision }, { ...input, status: "resolved" })).success, true);
  const updated = await get(id);
  assert.equal(updated.employee_name, "First Last");
  assert.equal(updated.employee_position, "Dev");
  assert.notEqual(updated.revision, record.revision);
  assert.equal(updated.status, "resolved");
  assert.equal(updated.created_at.getTime(), record.created_at.getTime());
  assert.equal((await actions.saveBlackRoomRecord({ id, revision: record.revision }, input)).success, false);
  assert.equal((await get(id)).status, "resolved");
});

test("deleted employees retain historical identity and existing records remain editable", async () => {
  const id = randomUUID();
  await actions.saveBlackRoomRecord({ id, revision: null }, input);
  await db.exec("DELETE FROM app_employees WHERE id='E1'");
  const record = await get(id);
  assert.equal(record.employee_id, null);
  assert.equal(record.employee_name, "First Last");
  assert.equal((await actions.saveBlackRoomRecord({ id, revision: record.revision }, { ...input, agreement: "Followed up" })).success, true);
  assert.equal((await get(id)).employee_id, null);
});

test("rejects unauthorized writes, invalid dates, blank details and unknown employees", async () => {
  allowed = false;
  assert.equal((await actions.saveBlackRoomRecord({ id: randomUUID(), revision: null }, input)).success, false);
  assert.equal(calls, 0);
  allowed = true;
  for (const patch of [{ meeting_date: "2026-02-30" }, { follow_up_date: "2026-09-30" },
    { meeting_time: "25:00" }, { details: " " }, { kind: "other" }, { employee_id: "unknown" }]) {
    assert.equal((await actions.saveBlackRoomRecord({ id: randomUUID(), revision: null }, { ...input, ...patch })).success, false);
  }
  assert.equal((await db.query("SELECT count(*)::int AS count FROM app_black_room_records")).rows[0].count, 0);
});

test("duplicate submissions and database failures never report success", async () => {
  const identity = { id: randomUUID(), revision: null };
  assert.equal((await actions.saveBlackRoomRecord(identity, input)).success, true);
  assert.equal((await actions.saveBlackRoomRecord(identity, input)).success, false);
  fail = true;
  assert.equal((await actions.saveBlackRoomRecord({ id: randomUUID(), revision: null }, input)).success, false);
});

test("history shows employee, warning, status and a dialog action, with an honest empty state", async () => {
  const { BlackRoomManager } = load("src/app/dashboard/black-room/black-room-manager.tsx", {
    "@/lib/black-room": lib, "./actions": actions, "./black-room.module.css": {},
  });
  const id = randomUUID();
  await actions.saveBlackRoomRecord({ id, revision: null }, input);
  const raw = await get(id);
  const record = { ...raw, meeting_date: "2026-10-01", follow_up_date: "2026-10-08" };
  const render = (records) => renderToStaticMarkup(React.createElement(BlackRoomManager, {
    records, employees: [{ id: "E1", first_name: "First", last_name: "Last" }], actorName: "Admin", today: "2026-10-01", time: "09:30",
  }));
  const markup = render([record]);
  assert.match(markup, /First Last/);
  assert.match(markup, /มาทำงานสาย/);
  assert.match(markup, /รอติดตาม/);
  assert.match(markup, /aria-haspopup="dialog"/);
  assert.match(render([]), /ยังไม่มีบันทึกการพูดคุย/);
});
