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
let actor, allowed, calls, fail;
function from(table) {
  assert.ok(["app_project_scrums", "app_projects", "app_project_members"].includes(table));
  let mode = "select", columns = "*", payload, joined = false;
  const filters = [], ordering = [];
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
    else if (ordering.length) sql += ` ORDER BY ${ordering.join(",")}`;
    try {
      const { rows } = await db.query(sql, values);
      if (joined) for (const row of rows) row.app_users = (await db.query("SELECT name FROM app_users WHERE id=$1", [row.user_id])).rows[0];
      return { data: single ? rows[0] ?? null : rows, error: null };
    } catch (error) { return { data: null, error }; }
  }
  const chain = {
    select(value) { joined = value.includes("app_users"); columns = joined ? "user_id" : value; return chain; },
    insert(value) { mode = "insert"; payload = value; return chain; },
    update(value) { mode = "update"; payload = value; return chain; },
    eq(key, value) { filters.push([key, value]); return chain; },
    order(key) { ordering.push(key); return chain; },
    single: () => run(true), maybeSingle: () => run(true),
    then: (resolve, reject) => run(false).then(resolve, reject),
  };
  return chain;
}
const access = load("src/lib/access.ts");
const lib = load("src/lib/scrum.ts", { "@/lib/access": access });
const data = load("src/lib/scrum-data.ts", {
  "server-only": {}, "@/lib/scrum": lib,
  "@/lib/supabase": { getSupabaseAdmin: () => ({ from }) },
  "@/lib/project-tasks": { isProjectMember: async (project, user) => {
    calls++;
    if (fail) return false;
    return (await db.query("SELECT user_id FROM app_project_members WHERE project_id=$1 AND user_id=$2", [project, user])).rows.length > 0;
  } },
});
const actions = load("src/app/dashboard/scrum/actions.ts", {
  "@/lib/auth": { requireUser: async () => actor },
  "@/lib/page-access": { hasPageAccess: async (_actor, key) => { assert.equal(key, "scrum"); return allowed; } },
  "@/lib/supabase": { getSupabaseAdmin: () => ({ from }) },
  "@/lib/scrum": lib, "@/lib/scrum-data": data, "next/cache": { revalidatePath() {} },
});
const input = { project_id: 1, user_id: 1, scrum_date: "2026-10-01", completed: "แก้เคส A",
  planned: "ทดสอบเคส B", blockers: "รอข้อมูล", discussion_note: "หัวหน้าช่วยประสาน" };
const save = (value = input, identity = { id: randomUUID(), revision: null }) => actions.saveScrumRecord(identity, value);
const get = async () => (await db.query("SELECT * FROM app_project_scrums ORDER BY created_at")).rows;
before(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE app_users(id integer PRIMARY KEY, name text);
    INSERT INTO app_users VALUES(1,'One'),(2,'Two'),(3,'Three'),(4,'Admin'),(5,'Head');
    CREATE TABLE app_projects(id bigint PRIMARY KEY);
    INSERT INTO app_projects VALUES(1),(2);
    CREATE TABLE app_project_members(project_id bigint,user_id integer,PRIMARY KEY(project_id,user_id));
    CREATE TABLE app_role_page_permissions(role text,page_key text,can_view boolean,PRIMARY KEY(role,page_key));`);
  await db.exec(read("supabase/migrations/031_project_scrum.sql"));
  await db.exec(read("supabase/migrations/031_project_scrum.sql"));
});
beforeEach(async () => {
  actor = { id: 1, name: "One", username: "one", role: "normal" }; allowed = true; calls = 0; fail = false;
  await db.exec("DELETE FROM app_project_scrums; DELETE FROM app_project_members; INSERT INTO app_project_members VALUES(1,1),(1,2),(2,3),(1,5);");
});
after(async () => { await db.close(); });

test("members save only themselves, and inaccessible projects or revoked page access cannot be written", async () => {
  assert.equal((await save({ ...input, user_id: 2 })).success, false);
  assert.equal((await save({ ...input, project_id: 2 })).success, false);
  allowed = false; calls = 0;
  assert.equal((await save()).success, false);
  assert.equal(calls, 0);
  assert.equal((await get()).length, 0);
});

test("heads save for members of their own projects; admins access all projects but cannot target nonmembers", async () => {
  actor = { id: 5, username: "head", role: "center_head" };
  assert.equal((await save()).success, true);
  assert.equal((await save({ ...input, project_id: 2, user_id: 3 })).success, false);
  actor = { id: 4, username: "admin", role: "admin" };
  assert.equal((await save({ ...input, project_id: 2, user_id: 3 })).success, true);
  assert.equal((await save({ ...input, project_id: 2, user_id: 2 })).success, false);
  assert.equal((await save({ ...input, project_id: 999, user_id: 3 })).success, false);
  assert.equal((await get()).length, 2);
});

test("one record per member per project per day, with dates and projects isolated", async () => {
  assert.equal((await save()).success, true);
  assert.equal((await save()).success, false);
  assert.equal((await save({ ...input, scrum_date: "2026-10-02" })).success, true);
  const first = await data.getScrumRecords(1, "2026-10-01");
  assert.equal(first.records.length, 1);
  assert.equal(first.records[0].completed, input.completed);
  assert.equal((await data.getScrumRecords(2, "2026-10-01")).records.length, 0);
  assert.equal((await data.getScrumRecords(1, "2026-10-03")).records.length, 0);
});

test("revisions prevent concurrent overwrites and immutable identity filters prevent changing member, project or date", async () => {
  await save();
  const original = (await get())[0];
  actor = { id: 4, username: "admin", role: "admin" };
  const identity = { id: original.id, revision: original.revision };
  for (const patch of [{ user_id: 2 }, { project_id: 2, user_id: 3 }, { scrum_date: "2026-10-02" }])
    assert.equal((await save({ ...input, ...patch, completed: "tampered" }, identity)).success, false);
  assert.equal((await save({ ...input, completed: "Updated" }, identity)).success, true);
  assert.equal((await save({ ...input, completed: "Stale" }, identity)).success, false);
  const updated = (await get())[0];
  assert.equal(updated.completed, "Updated");
  assert.equal(updated.created_by, 1);
  assert.equal(updated.updated_by, 4);
  assert.notEqual(updated.revision, original.revision);
});

test("membership removal preserves history but prevents further edits", async () => {
  await save();
  const original = (await get())[0];
  await db.exec("DELETE FROM app_project_members WHERE project_id=1 AND user_id=1");
  actor = { id: 4, username: "admin", role: "admin" };
  assert.equal((await save(input, { id: original.id, revision: original.revision })).success, false);
  assert.equal((await get())[0].member_name, "One");
});

test("validates real dates and required summaries, handles save failures, and disallows direct browser database access", async () => {
  for (const patch of [{ scrum_date: "2026-02-30" }, { completed: " " }, { planned: "" }, { blockers: "x".repeat(10001) }])
    assert.equal((await save({ ...input, ...patch })).success, false);
  fail = true;
  assert.equal((await save()).success, false);
  fail = false;
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`SET ROLE ${role}`);
    try { await assert.rejects(db.query("SELECT * FROM app_project_scrums"), { code: "42501" }); }
    finally { await db.exec("RESET ROLE"); }
  }
});

test("board combines missing and submitted members and preserves former members in historical views", () => {
  const record = { ...input, id: randomUUID(), member_name: "Former", user_id: 3 };
  const board = lib.buildScrumBoard([{ id: 1, name: "One" }, { id: 2, name: "Two" }], [record]);
  assert.equal(board.length, 3);
  assert.equal(board[0].record, undefined);
  assert.equal(board[2].current, false);
  assert.equal(board[2].name, "Former");
});

test("UI exposes only own editing for members, all current editing for heads, and shows blockers and progress", async () => {
  await save();
  const { ScrumBoard } = load("src/app/dashboard/scrum/scrum-board.tsx", {
    "@/lib/scrum": lib, "./actions": actions, "./scrum.module.css": {},
  });
  const members = [{ id: 1, name: "One" }, { id: 2, name: "Two" }];
  const record = { ...(await get())[0], scrum_date: "2026-10-01" };
  const render = (canLead) => renderToStaticMarkup(React.createElement(ScrumBoard, {
    projectId: 1, projectName: "Project", date: "2026-10-01", members, records: [record], currentUserId: 1, canLead,
  }));
  const normal = render(false);
  assert.match(normal, /aria-label="แก้ไข Scrum ของ One"/);
  assert.doesNotMatch(normal, /aria-label="บันทึก Scrum ของ Two"/);
  assert.match(normal, /รอข้อมูล/);
  assert.match(normal, /1 \/ 2/);
  assert.match(render(true), /aria-label="บันทึก Scrum ของ Two"/);
});
