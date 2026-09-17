import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";

const require = createRequire(import.meta.url);
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function updateFixture({ allowed = true, exists = true, failure = false } = {}) {
  const writes = [];
  const revalidated = [];
  const actions = load("src/app/evaluation-actions.ts", {
    "next/cache": { revalidatePath: (path) => revalidated.push(path) },
    "next/navigation": { redirect: (url) => { throw new Error(url); } },
    "@/lib/auth": { requireUser: async () => ({ id: 99 }) },
    "@/lib/access": { canAccessHr: () => allowed },
    "@/lib/evaluation-positions": load("src/lib/evaluation-positions.ts"),
    "@/lib/supabase": { getSupabaseAdmin: () => ({ from: (table) => {
      assert.equal(table, "app_employee_evaluations");
      return { update: (data) => ({ eq: (column, id) => {
        assert.equal(column, "id");
        writes.push({ id, data });
        return { select: () => ({ maybeSingle: async () => ({
          data: exists ? { id } : null, error: failure ? { message: "Failed" } : null,
        }) }) };
      } }) };
    } }) },
  });
  const form = new FormData();
  for (const [key, value] of Object.entries({
    evaluation_round: "30", evaluation_date: "2026-09-17", evaluation_time: "10:30",
    employee_code: "EMP-002", employee_name: "Updated Employee", employee_position: "BA",
    evaluation_details: "Updated details",
  })) form.set(key, value);
  return { actions, form, writes, revalidated };
}

test("edit updates the selected evaluation and preserves original evaluator and creation date", async () => {
  const f = updateFixture();
  await assert.rejects(f.actions.updateEvaluation(42, f.form), /\?success=.*#evaluation-history/);
  assert.equal(f.writes.length, 1);
  const { id, data } = f.writes[0];
  assert.equal(id, 42);
  for (const [key, value] of f.form.entries()) {
    assert.equal(data[key], key === "evaluation_round" ? Number(value) : value);
  }
  assert.ok(Number.isFinite(Date.parse(data.updated_at)));
  assert.equal("evaluator_id" in data, false);
  assert.equal("created_at" in data, false);
  assert.deepEqual(f.revalidated, ["/dashboard/evaluations"]);
});

test("edit rejects unauthorized requests, invalid IDs and incomplete data before writing", async () => {
  const denied = updateFixture({ allowed: false });
  await assert.rejects(denied.actions.updateEvaluation(42, denied.form), /\?error=/);
  assert.equal(denied.writes.length, 0);
  const f = updateFixture();
  for (const id of [0, -1, 1.5, NaN]) {
    await assert.rejects(f.actions.updateEvaluation(id, f.form), /\?error=/);
  }
  f.form.set("employee_position", "invalid");
  await assert.rejects(f.actions.updateEvaluation(42, f.form), /\?error=.*&edit=42/);
  f.form.set("employee_position", "Dev");
  f.form.set("employee_name", " ");
  await assert.rejects(f.actions.updateEvaluation(42, f.form), /\?error=.*&edit=42/);
  assert.equal(f.writes.length, 0);
});

test("edit reports deleted records and database failures without announcing success", async () => {
  for (const options of [{ exists: false }, { failure: true }]) {
    const f = updateFixture(options);
    await assert.rejects(f.actions.updateEvaluation(42, f.form), /\?error=/);
    assert.equal(f.revalidated.length, 0);
  }
});

function load(path, mocks = {}) {
  const compiled = ts.transpileModule(read(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  vm.runInNewContext(compiled.outputText, {
    module: mod, exports: mod.exports,
    require: (name) => mocks[name] ?? require(name),
  });
  return mod.exports;
}

test("position migration preserves history, accepts four positions, rejects invalid values and is repeatable", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("supabase/schema.sql"));
    await db.exec(read("supabase/migrations/003_employee_evaluations.sql"));
    await db.exec(`
      INSERT INTO app_users (id,name,username,email,password_hash,updated_at)
        VALUES (1,'Tester','tester','test@example.com','test',now());
      INSERT INTO app_employee_evaluations
        (evaluation_round,evaluation_date,evaluation_time,employee_code,employee_name,evaluation_details,evaluator_id)
        VALUES (7,'2026-09-16','09:00','EMP-001','Employee','Original details',1);
    `);
    const migration = read("supabase/migrations/025_employee_evaluation_position.sql");
    await db.exec(migration);
    await db.exec(migration);
    const { rows } = await db.query("SELECT employee_position,evaluation_details FROM app_employee_evaluations");
    assert.deepEqual(rows, [{ employee_position: null, evaluation_details: "Original details" }]);
    for (const position of ["Dev", "UX/UI", "Tester", "BA"]) {
      await db.query("UPDATE app_employee_evaluations SET employee_position=$1", [position]);
    }
    await assert.rejects(db.query("UPDATE app_employee_evaluations SET employee_position=$1", ["invalid"]), { code: "23514" });
  } finally {
    await db.close();
  }
});

test("create action saves each position and rejects missing or invalid positions before writing", async () => {
  const writes = [];
  const actions = load("src/app/evaluation-actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect: (url) => { throw new Error(url); } },
    "@/lib/auth": { requireUser: async () => ({ id: 1 }) },
    "@/lib/access": { canAccessHr: () => true },
    "@/lib/evaluation-positions": load("src/lib/evaluation-positions.ts"),
    "@/lib/supabase": { getSupabaseAdmin: () => ({ from: () => ({
      insert: async (data) => { writes.push(data); return { error: null }; },
    }) }) },
  });
  const form = new FormData();
  for (const [key, value] of Object.entries({
    evaluation_round: "7", evaluation_date: "2026-09-16", evaluation_time: "09:00",
    employee_code: "EMP-001", employee_name: "Employee", evaluation_details: "Details",
  })) form.set(key, value);
  for (const position of [null, "", "invalid"]) {
    if (position === null) form.delete("employee_position");
    else form.set("employee_position", position);
    await assert.rejects(actions.createEvaluation(form), /\?error=/);
  }
  assert.equal(writes.length, 0);
  for (const position of ["Dev", "UX/UI", "Tester", "BA"]) {
    form.set("employee_position", position);
    await assert.rejects(actions.createEvaluation(form), /\?success=/);
    assert.equal(writes.at(-1).employee_position, position);
  }
  assert.equal(writes.length, 4);
});
