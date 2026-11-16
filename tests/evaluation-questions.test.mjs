import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { before, beforeEach, after, test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";

const require = createRequire(import.meta.url);
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const migration = read("supabase/migrations/027_evaluation_questions.sql") + "\n" + read("supabase/migrations/032_dev_seven_day_questions.sql");
const db = new PGlite();
let actor, pageAllowed, calls, dbFailure;

function load(path, mocks = {}) {
  const { outputText } = ts.transpileModule(read(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  vm.runInNewContext(outputText, {
    module: mod, exports: mod.exports,
    require: (name) => mocks[name] ?? require(name),
  });
  return mod.exports;
}

// Run the real action queries against PostgreSQL in memory, without touching Supabase.
function from(table) {
  assert.equal(table, "app_evaluation_questions");
  let mode = "select", payload, columns = "*";
  const filters = [], ordering = [];
  async function run(single = false) {
    calls++;
    if (dbFailure === "throw") throw new Error("Connection failed");
    if (dbFailure) return { data: null, error: { code: dbFailure } };
    const values = [];
    const bind = (value) => { values.push(value); return `$${values.length}`; };
    let sql;
    if (mode === "insert") {
      sql = `INSERT INTO ${table} (${Object.keys(payload).join(",")}) VALUES (${Object.values(payload).map(bind).join(",")})`;
    } else if (mode === "update") {
      sql = `UPDATE ${table} SET ${Object.entries(payload).map(([key, value]) => `${key}=${bind(value)}`).join(",")}`;
    } else sql = `SELECT ${columns} FROM ${table}`;
    if (filters.length) sql += ` WHERE ${filters.map(([key, value]) => `${key}=${bind(value)}`).join(" AND ")}`;
    if (mode === "select" && ordering.length) sql += ` ORDER BY ${ordering.join(",")}`;
    if (mode !== "select") sql += ` RETURNING ${columns}`;
    try {
      const { rows } = await db.query(sql, values);
      return { data: single ? rows[0] ?? null : rows, error: null };
    } catch (error) { return { data: null, error }; }
  }
  const chain = {
    insert(value) { mode = "insert"; payload = value; return chain; },
    update(value) { mode = "update"; payload = value; return chain; },
    select(value) { columns = value; return chain; },
    eq(key, value) { filters.push([key, value]); return chain; },
    order(key, options) { ordering.push(`${key} ${options.ascending ? "ASC" : "DESC"}`); return chain; },
    single: () => run(true), maybeSingle: () => run(true),
    then: (resolve, reject) => run().then(resolve, reject),
  };
  return chain;
}

const defaults = load("src/lib/evaluation-questions.ts");
const shared = {
  "@/lib/supabase": { getSupabaseAdmin: () => ({ from }) },
  "@/lib/evaluation-question-bank": load("src/lib/evaluation-question-bank.ts"),
};
const actions = load("src/app/evaluation-question-actions.ts", {
  ...shared,
  "next/cache": { revalidatePath(path) { assert.equal(path, "/dashboard/evaluations"); } },
  "@/lib/auth": { requireUser: async () => { if (!actor) throw new Error("Login required"); return actor; } },
  "@/lib/access": load("src/lib/access.ts"),
  "@/lib/page-access": { hasPageAccess: async () => pageAllowed },
});
const { getEvaluationQuestionBank } = load("src/lib/evaluation-question-data.ts", {
  ...shared, "server-only": {}, "@/lib/evaluation-questions": defaults,
});
const question = async (id) => (await db.query("SELECT * FROM app_evaluation_questions WHERE id=$1", [id])).rows[0];
const input = (overrides = {}) => ({ groupId: "dev-7-1", text: "New question", guidance: "Expected answer", ...overrides });

before(async () => {
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;");
  await db.exec(read("supabase/schema.sql"));
  await db.exec(read("supabase/migrations/003_employee_evaluations.sql"));
  await db.exec(`INSERT INTO app_users (id,name,username,email,password_hash,updated_at)
    VALUES (1,'Reviewer','reviewer','reviewer@example.com','test',now());
    INSERT INTO app_employee_evaluations (evaluation_round,evaluation_date,evaluation_time,employee_code,employee_name,evaluation_details,evaluator_id)
    VALUES (7,'2026-09-18','09:00','EMP-1','Employee','Original question and employee answer',1);`);
  await db.exec(migration);
});
beforeEach(async () => {
  await db.exec("TRUNCATE app_evaluation_questions RESTART IDENTITY;");
  await db.exec(migration);
  actor = { id: 1, role: "hr", username: "reviewer" };
  pageAllowed = true;
  calls = 0;
  dbFailure = null;
});
after(() => db.close());

test("migration seeds all original questions and restricts database access", async () => {
  const expected = defaults.getDefaultEvaluationQuestions();
  const bank = await getEvaluationQuestionBank();
  assert.equal(bank.available, true);
  assert.equal(bank.questions.length, 127);
  for (const seed of expected) {
    const row = bank.questions.find((item) => item.id === seed.id);
    assert.ok(row);
    for (const key of ["text", "guidance", "group_id", "sort_order"]) assert.equal(row[key], seed[key]);
  }
  const { rows } = await db.query(`SELECT
    has_table_privilege('anon','app_evaluation_questions','SELECT') AS anon_read,
    has_table_privilege('authenticated','app_evaluation_questions','UPDATE') AS client_write,
    has_table_privilege('service_role','app_evaluation_questions','UPDATE') AS server_write`);
  assert.deepEqual(rows[0], { anon_read: false, client_write: false, server_write: true });
});

test("seven-day additions have 5/6/5/4 questions, support management and preserve changes on rerun", async () => {
  const bank = await getEvaluationQuestionBank();
  const groups = shared["@/lib/evaluation-question-bank"].evaluationQuestionGroups;
  for (const [groupId, count] of [["dev-7-3", 5], ["dev-7-4", 6], ["dev-7-5", 5], ["dev-7-6", 4]]) {
    const rows = bank.questions.filter((q) => q.group_id === groupId);
    assert.equal(rows.length, count);
    assert.ok(rows.every((q) => q.guidance.length > 0));
    assert.equal(groups.find((g) => g.id === groupId).round, 7);
    assert.equal((await actions.createEvaluationQuestion(input({ groupId }))).success, true);
  }
  const first = await question("dev-7-3-1");
  const second = await question("dev-7-3-2");
  assert.equal((await actions.updateEvaluationQuestion(input({ groupId: first.group_id, id: first.id, revision: first.revision, text: "Edited storage question" }))).success, true);
  assert.equal((await actions.deleteEvaluationQuestion({ id: second.id, revision: second.revision })).success, true);
  await db.exec(migration);
  assert.equal((await question(first.id)).text, "Edited storage question");
  assert.equal((await question(second.id)).is_active, false);
});

test("create persists normalized text and guidance at the end of its group and prevents duplicate active questions", async () => {
  assert.equal((await actions.createEvaluationQuestion(input({ text: " New\n  question " }))).success, true);
  const bank = await getEvaluationQuestionBank();
  const created = bank.questions.at(-1);
  assert.equal(created.text, "New question");
  assert.equal(created.guidance, "Expected answer");
  assert.equal(created.group_id, "dev-7-1");
  assert.ok(created.sort_order >= 1000);
  assert.equal((await actions.createEvaluationQuestion(input({ text: "new question" }))).success, false);
  assert.equal((await actions.createEvaluationQuestion(input({ groupId: "dev-common" }))).success, true);
  assert.equal((await getEvaluationQuestionBank()).questions.filter((q) => q.group_id === "dev-common").length, 13);
});

test("edit and delete reject stale revisions, persist across reads and migration reruns, and preserve evaluations", async () => {
  const first = await question("dev-7-1-1");
  assert.equal((await actions.updateEvaluationQuestion(input({ id: first.id, revision: first.revision }))).success, true);
  const edited = await question(first.id);
  assert.equal(edited.text, "New question");
  assert.notEqual(edited.revision, first.revision);
  assert.equal((await actions.updateEvaluationQuestion(input({ id: first.id, revision: first.revision, text: "Stale edit" }))).success, false);
  assert.equal((await actions.deleteEvaluationQuestion({ id: first.id, revision: first.revision })).success, false);
  await db.exec(migration);
  assert.equal((await question(first.id)).text, "New question");
  assert.equal((await actions.deleteEvaluationQuestion({ id: edited.id, revision: edited.revision })).success, true);
  assert.equal((await getEvaluationQuestionBank()).questions.some((q) => q.id === first.id), false);
  await db.exec(migration);
  assert.equal((await question(first.id)).is_active, false);
  assert.equal((await actions.createEvaluationQuestion(input())).success, true);
  const { rows } = await db.query("SELECT evaluation_details FROM app_employee_evaluations");
  assert.equal(rows[0].evaluation_details, "Original question and employee answer");
});

test("unauthorized roles, missing page access and invalid input never write to the database", async () => {
  const saved = await question("dev-7-1-1");
  for (const allowed of [false, true]) {
    pageAllowed = allowed;
    actor.role = allowed ? "normal" : "hr";
    assert.equal((await actions.createEvaluationQuestion(input())).success, false);
    assert.equal((await actions.updateEvaluationQuestion(input({ id: saved.id, revision: saved.revision }))).success, false);
    assert.equal((await actions.deleteEvaluationQuestion({ id: saved.id, revision: saved.revision })).success, false);
  }
  actor.role = "hr";
  for (const invalid of [{ text: " \n " }, { text: "x".repeat(1001) }, { guidance: "x".repeat(2001) }, { groupId: "invalid" }]) {
    assert.equal((await actions.createEvaluationQuestion(input(invalid))).success, false);
  }
  assert.equal((await actions.deleteEvaluationQuestion({ id: saved.id, revision: "invalid" })).success, false);
  assert.equal(calls, 0);
  actor = null;
  await assert.rejects(actions.createEvaluationQuestion(input()), /Login required/);
});

test("empty banks stay empty, missing migrations keep default questions read-only, and connection failures report errors", async () => {
  await db.exec("UPDATE app_evaluation_questions SET is_active=false");
  const empty = await getEvaluationQuestionBank();
  assert.equal(empty.available, true);
  assert.equal(empty.questions.length, 0);
  dbFailure = "PGRST205";
  const fallback = await getEvaluationQuestionBank();
  assert.equal(fallback.available, false);
  assert.equal(fallback.questions.length, 127);
  assert.ok(fallback.message);
  assert.equal((await actions.createEvaluationQuestion(input())).success, false);
  dbFailure = "throw";
  const unavailable = await getEvaluationQuestionBank();
  assert.equal(unavailable.available, false);
  assert.equal(unavailable.questions.length, 0);
  assert.ok(unavailable.message);
  assert.equal((await actions.createEvaluationQuestion(input())).success, false);
});
