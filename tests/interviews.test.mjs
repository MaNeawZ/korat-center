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
  const { outputText } = ts.transpileModule(read(path), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
  const mod = { exports: {} };
  vm.runInNewContext(outputText, { module: mod, exports: mod.exports, require: (name) => mocks[name] ?? require(name) });
  return mod.exports;
}
const bank = load("src/lib/interview-questions.ts");
const lib = load("src/lib/interviews.ts", { "./interview-questions": bank });
const setsLib = load("src/lib/interview-question-sets.ts", { "./interview-questions": bank });
const db = new PGlite();
let actor, allowed, calls, failure;

// Run the actual action's filters and mutations against an isolated PostgreSQL.
function from(table) {
  assert.ok(["app_junior_interviews", "app_interview_question_sets"].includes(table));
  let mode = "select", payload, columns = "*";
  const filters = [], ordering = [];
  async function run(single = true) {
    calls++;
    if (failure === "throw") throw new Error("Offline");
    if (failure) return { data: null, error: { code: failure } };
    const values = [];
    const bind = (value) => { values.push(typeof value === "object" && value !== null ? JSON.stringify(value) : value); return `$${values.length}`; };
    let sql;
    if (mode === "insert") sql = `INSERT INTO ${table} (${Object.keys(payload).join(",")}) VALUES (${Object.values(payload).map(bind).join(",")})`;
    else if (mode === "update") sql = `UPDATE ${table} SET ${Object.entries(payload).map(([key, value]) => `${key}=${bind(value)}`).join(",")}`;
    else if (mode === "delete") sql = `DELETE FROM ${table}`;
    else sql = `SELECT ${columns} FROM ${table}`;
    if (filters.length) sql += ` WHERE ${filters.map(([key, value]) => `${key}=${bind(value)}`).join(" AND ")}`;
    if (mode === "select" && ordering.length) sql += ` ORDER BY ${ordering.join(",")}`;
    if (mode !== "select") sql += ` RETURNING ${columns}`;
    try { const { rows } = await db.query(sql, values); return { data: single ? rows[0] ?? null : rows, error: null }; }
    catch (error) { return { data: null, error }; }
  }
  const chain = {
    insert(value) { mode = "insert"; payload = value; return chain; },
    update(value) { mode = "update"; payload = value; return chain; },
    delete() { mode = "delete"; return chain; },
    select(value) { columns = value; return chain; },
    eq(key, value) { filters.push([key, value]); return chain; },
    order(key) { ordering.push(key); return chain; },
    single: run, maybeSingle: run,
    then: (resolve, reject) => run(false).then(resolve, reject),
  };
  return chain;
}
const setsData = load("src/lib/interview-question-set-data.ts", {
  "server-only": {}, "@/lib/supabase": { getSupabaseAdmin: () => ({ from }) },
  "@/lib/interview-question-sets": setsLib,
});
const actions = load("src/app/dashboard/interviews/actions.ts", {
  "@/lib/auth": { requireUser: async () => { if (!actor) throw new Error("Login required"); return actor; } },
  "@/lib/page-access": { hasPageAccess: async () => allowed },
  "@/lib/supabase": { getSupabaseAdmin: () => ({ from }) },
  "@/lib/interviews": lib,
  "@/lib/interview-questions": bank,
  "@/lib/interview-question-sets": setsLib,
  "@/lib/interview-question-set-data": setsData,
  "next/cache": { revalidatePath: () => {} },
});
const migration = read("supabase/migrations/028_junior_interviews.sql");
const setsMigration = read("supabase/migrations/029_interview_question_sets.sql");
const setActions = load("src/app/dashboard/interviews/questions/actions.ts", {
  "@/lib/auth": { requireUser: async () => { if (!actor) throw new Error("Login required"); return actor; } },
  "@/lib/page-access": { hasPageAccess: async () => allowed },
  "@/lib/interview-question-sets": setsLib,
  "next/cache": { revalidatePath: () => {} },
  "@/lib/supabase": { getSupabaseAdmin: () => ({ rpc: async (name, params) => {
    calls++;
    assert.equal(name, "save_interview_question_set");
    if (failure === "throw") throw new Error("Offline");
    if (failure) return { data: null, error: { code: failure } };
    try {
      const { rows } = await db.query("SELECT save_interview_question_set($1,$2,$3,$4) AS id", [params.p_role, params.p_expected_id, JSON.stringify(params.p_questions), params.p_actor]);
      return { data: rows[0].id, error: null };
    } catch (error) { return { data: null, error }; }
  } }) },
});
const row = async (id) => (await db.query("SELECT * FROM app_junior_interviews WHERE id=$1", [id])).rows[0];
function input(role = "frontend") { return { ...lib.newInterview("กรรมการทดสอบ", "2026-09-23"), candidateName: "ผู้สมัครทดสอบ", role }; }
function completed(role, ratio = 1, version = bank.latestInterviewVersion) {
  const data = input(role);
  data.version = version;
  data.answers = Object.fromEntries(bank.questionsForRole(role, version).map((q) => [q.id, { ...lib.emptyAnswer(), score: Math.floor(q.criteria.length * ratio), note: "อธิบายตัวอย่างและวิธีคิดได้" }]));
  return data;
}

before(async () => {
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;");
  await db.exec(read("supabase/schema.sql"));
  await db.exec(read("supabase/migrations/011_page_permissions.sql"));
  await db.exec("INSERT INTO app_users (id,name,username,email,password_hash,updated_at) VALUES (1,'Reviewer','reviewer','reviewer@example.test','unused',now())");
  await db.exec("INSERT INTO app_user_page_permissions (user_id,page_key,can_view) VALUES (1,'evaluations',false)");
  await db.exec(migration);
  await db.exec(setsMigration);
});
beforeEach(async () => {
  await db.exec("TRUNCATE app_junior_interviews");
  await db.exec("TRUNCATE app_interview_question_sets");
  await db.exec(setsMigration);
  actor = { id: 1, role: "normal" }; allowed = true; calls = 0; failure = null;
});
after(() => db.close());

test("each role gets a complete, separate bank with 100 equally weighted points", () => {
  assert.equal(new Set(bank.interviewQuestions.map((q) => q.id)).size, bank.interviewQuestions.length);
  for (const role of bank.interviewRoles) {
    const data = completed(role);
    const summary = lib.summarizeInterview(role, data.answers);
    assert.equal(summary.ready, true);
    assert.equal(summary.total, 100);
    assert.equal(summary.technical, 50);
    assert.equal(summary.potential, 50);
    assert.ok(bank.questionsForRole(role).every((q) => !q.role || q.role === role));
    assert.ok(bank.questionsForRole(role).every((q) => q.answer && q.followUp && q.criteria.length >= 3));
    assert.equal(lib.interviewSchema.safeParse(data).success, true);
  }
});

test("unanswered, zero, and skipped questions are distinct; one excellent answer is not a final result", () => {
  const data = input();
  const q = bank.questionsForRole(data.role)[0];
  let summary = lib.summarizeInterview(data.role, data.answers);
  assert.equal(summary.scored, 0); assert.equal(summary.ready, false);
  data.answers[q.id] = { ...lib.emptyAnswer(), score: q.criteria.length };
  summary = lib.summarizeInterview(data.role, data.answers);
  assert.equal(summary.total, 5); assert.equal(summary.ready, false);
  data.answers[q.id].score = 0;
  assert.equal(lib.summarizeInterview(data.role, data.answers).scored, 1);
  data.answers[q.id] = { ...lib.emptyAnswer(), skipped: true, note: "เลือกเล่าผลงานในรอบหน้า" };
  summary = lib.summarizeInterview(data.role, data.answers);
  assert.equal(summary.scored, 0); assert.equal(summary.skipped, 1); assert.equal(summary.ready, false);
});

test("skipped questions do not reduce a category, but minimum evidence coverage is required", () => {
  const data = completed("backend");
  data.answers["be-7"] = { ...lib.emptyAnswer(), skipped: true, note: "ข้ามข้อท้าทาย" };
  assert.equal(lib.summarizeInterview(data.role, data.answers).total, 100);
  assert.equal(lib.summarizeInterview(data.role, data.answers).ready, true);
  for (const q of bank.questionsForRole(data.role).filter((q) => q.category === "technical").slice(0, 5)) {
    data.answers[q.id] = { ...lib.emptyAnswer(), skipped: true, note: "เวลาไม่พอ" };
  }
  assert.equal(lib.summarizeInterview(data.role, data.answers).ready, false);
});

test("a weak core skill is surfaced even when mindset is high, without choosing a hiring decision", () => {
  const data = completed("fullstack");
  data.answers["program-1"].score = 0;
  const summary = lib.summarizeInterview(data.role, data.answers);
  assert.equal(summary.ready, true); assert.equal(summary.basicsMet, false);
  assert.match(summary.guidance, /พื้นฐาน/); assert.equal(data.decision, "pending");
  data.answers["program-1"] = { ...lib.emptyAnswer(), skipped: true, note: "ข้าม" };
  assert.equal(lib.summarizeInterview(data.role, data.answers).ready, false);
});

test("final decisions require completion, written evidence in every category, and a reason", () => {
  for (const decision of ["pass", "hold", "reject"]) {
    assert.equal(lib.interviewSchema.safeParse({ ...input(), decision, decisionReason: "มีเหตุผลประกอบการตัดสินใจ" }).success, false);
    const data = { ...completed("frontend"), decision, decisionReason: "มีเหตุผลประกอบการตัดสินใจ" };
    assert.equal(lib.interviewSchema.safeParse(data).success, true);
    data.decisionReason = "";
    assert.equal(lib.interviewSchema.safeParse(data).success, false);
    data.decisionReason = "มีเหตุผลประกอบการตัดสินใจ";
    data.answers["project-1"].note = "";
    assert.equal(lib.interviewSchema.safeParse(data).success, false);
  }
});

test("invalid dates, over-range scores, hidden role answers, and skipped scores are rejected", () => {
  const samples = [
    { interviewDate: "2026-02-30" }, { interviewTime: "25:00" }, { candidateName: "  " },
    { role: "admin" }, { portfolio: "javascript:alert(1)" },
    { answers: { "web-1": { ...lib.emptyAnswer(), score: 4 } } },
    { answers: { "be-1": { ...lib.emptyAnswer(), score: 1 } } },
    { answers: { "web-1": { ...lib.emptyAnswer(), score: -1 } } },
    { answers: { "web-1": { ...lib.emptyAnswer(), score: 1.5 } } },
    { answers: { "web-1": { ...lib.emptyAnswer(), score: 1, skipped: true, note: "ข้าม" } } },
    { answers: { "web-1": { ...lib.emptyAnswer(), skipped: true } } },
  ];
  for (const sample of samples) assert.equal(lib.interviewSchema.safeParse({ ...input(), ...sample }).success, false, JSON.stringify(sample));
});

test("migration locks browser access, copies explicit permissions, and reruns without overwriting grants", async () => {
  const { rows } = await db.query("SELECT has_table_privilege('anon','app_junior_interviews','SELECT') AS public_read, has_table_privilege('authenticated','app_junior_interviews','INSERT') AS browser_write, has_table_privilege('service_role','app_junior_interviews','UPDATE') AS server_write");
  assert.deepEqual(rows[0], { public_read: false, browser_write: false, server_write: true });
  assert.equal((await db.query("SELECT can_view FROM app_role_page_permissions WHERE role='hr' AND page_key='interviews'")).rows[0].can_view, true);
  assert.equal((await db.query("SELECT can_view FROM app_user_page_permissions WHERE user_id=1 AND page_key='interviews'")).rows[0].can_view, false);
  await db.exec("UPDATE app_user_page_permissions SET can_view=true WHERE user_id=1 AND page_key='interviews'");
  await db.exec(migration);
  assert.equal((await db.query("SELECT can_view FROM app_user_page_permissions WHERE user_id=1 AND page_key='interviews'")).rows[0].can_view, true);
});

test("drafts persist and reopen with per-question evidence, hints, snapshot, and server-computed totals", async () => {
  const id = randomUUID();
  const data = input("backend");
  data.answers["be-6"] = { ...lib.emptyAnswer(), score: 2, note: "บอกว่าค้นหาเร็วขึ้น", hint: "applied", hintNote: "หลังเทียบกับหนังสือ เห็นต้นทุนพื้นที่" };
  const result = await actions.saveInterview({ id, revision: null }, { ...data, score: 100, created_by: 999 });
  assert.equal(result.success, true);
  const saved = await row(id);
  assert.equal(saved.score, null); assert.equal(saved.created_by, 1);
  assert.equal(saved.document.answers["be-6"].hint, "applied");
  assert.equal(saved.document.answers["be-6"].note, data.answers["be-6"].note);
  assert.equal(saved.question_snapshot.length, bank.questionsForRole("backend").length);
  assert.equal(saved.question_snapshot.find((q) => q.id === "be-6").answer, bank.interviewQuestions.find((q) => q.id === "be-6").answer);
  const final = { ...completed("backend"), decision: "pass", decisionReason: "มีหลักฐานพื้นฐานและการเรียนรู้ครบ" };
  assert.equal((await actions.saveInterview({ id, revision: result.revision }, final)).success, true);
  assert.equal(Number((await row(id)).score), 100);
  assert.equal((await row(id)).decision, "pass");
});

test("stale edits/deletes and retried creates do not overwrite an existing interview", async () => {
  const id = randomUUID();
  const first = await actions.saveInterview({ id, revision: null }, input());
  const second = await actions.saveInterview({ id, revision: first.revision }, { ...input(), candidateName: "ชื่อที่แก้แล้ว" });
  assert.equal(second.success, true);
  assert.equal((await actions.saveInterview({ id, revision: first.revision }, input())).success, false);
  assert.equal((await actions.saveInterview({ id, revision: null }, input())).success, false);
  assert.equal((await actions.deleteInterview({ id, revision: first.revision })).success, false);
  assert.equal((await row(id)).candidate_name, "ชื่อที่แก้แล้ว");
  assert.equal((await actions.deleteInterview({ id, revision: second.revision })).success, true);
  assert.equal(await row(id), undefined);
});

test("authentication, revoked access, and invalid input cannot reach persistence; page-granted committee members can", async () => {
  const identity = { id: randomUUID(), revision: null };
  actor = null;
  await assert.rejects(actions.saveInterview(identity, input()), /Login required/);
  await assert.rejects(actions.deleteInterview({ ...identity, revision: randomUUID() }), /Login required/);
  actor = { id: 1, role: "normal" }; allowed = false;
  assert.equal((await actions.saveInterview(identity, input())).success, false);
  assert.equal((await actions.deleteInterview({ ...identity, revision: randomUUID() })).success, false);
  allowed = true;
  assert.equal((await actions.saveInterview(identity, { ...input(), candidateName: "" })).success, false);
  assert.equal((await actions.saveInterview({ id: "bad", revision: null }, input())).success, false);
  assert.equal(calls, 0);
  assert.equal((await actions.saveInterview(identity, input())).success, true);
});

test("database failures return retryable errors without false success", async () => {
  for (const code of ["42P01", "throw"]) {
    failure = code;
    assert.equal((await actions.saveInterview({ id: randomUUID(), revision: null }, input())).success, false);
    assert.equal((await actions.deleteInterview({ id: randomUUID(), revision: randomUUID() })).success, false);
  }
  assert.equal((await db.query("SELECT count(*) AS count FROM app_junior_interviews")).rows[0].count, 0);
});

test("saved interviews render Thai details, restored scores, and all role-specific print evidence", () => {
  const { InterviewForm } = load("src/app/dashboard/interviews/interview-form.tsx", {
    "next/navigation": { useRouter: () => ({}) },
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children), __esModule: true },
    "@/lib/interview-questions": bank, "@/lib/interviews": lib,
    "./actions": {}, "./interviews.module.css": {},
  });
  for (const role of bank.interviewRoles) {
    const data = completed(role);
    data.answers["project-1"].hint = "applied";
    data.answers["project-1"].hintNote = "ทดสอบข้อความหลังใบ้";
    const html = renderToStaticMarkup(React.createElement(InterviewForm, { id: randomUUID(), initial: data, initialRevision: randomUUID() }));
    assert.match(html, /value="ผู้สมัครทดสอบ"/);
    assert.match(html, /100\.0/);
    assert.match(html, /ทดสอบข้อความหลังใบ้/);
    assert.match(html, /checked=""[^>]*value="5"/);
    for (const q of bank.interviewQuestions.filter((q) => q.role || q.roles)) {
      // Every question is present in the print report only when it applies to the saved role.
      const escaped = q.title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;");
      assert.equal(html.includes(escaped), q.role === role || !!q.roles?.includes(role), q.id);
    }
  }
});

test("unauthenticated page redirects contain only valid ASCII header characters", async () => {
  const auth = load("src/lib/auth.ts", {
    "server-only": {}, "next/headers": { cookies: async () => ({ get: () => undefined }) },
    "next/navigation": { redirect: (url) => { throw new Error(url); } },
    "jose": {}, "@/lib/users": {},
  });
  await assert.rejects(auth.requireUser(), (error) => {
    assert.ok(/^[\x20-\x7E]+$/.test(error.message));
    assert.equal(decodeURIComponent(error.message), "/?error=กรุณาเข้าสู่ระบบ");
    return true;
  });
});

test("version 2 includes all ten requested questions and each changes its weighted category score", () => {
  const legacyIds = new Set(bank.interviewRoles.flatMap((role) => bank.questionsForRole(role, 1).map((q) => q.id)));
  const added = bank.interviewQuestions.filter((q) => !legacyIds.has(q.id));
  assert.equal(added.length, 10);
  assert.equal(lib.newInterview("กรรมการ", "2026-09-23").version, 2);
  for (const role of bank.interviewRoles) {
    const questions = bank.questionsForRole(role, 2);
    assert.equal(questions.length, { frontend: 38, backend: 39, fullstack: 37 }[role]);
    assert.equal(questions.some((q) => q.id === "sql-1"), role !== "frontend");
    assert.ok(questions.some((q) => q.id === "docker-1"));
    assert.ok(questions.some((q) => q.id === "docker-2"));
    for (const q of added.filter((q) => questions.some((item) => item.id === q.id))) {
      const data = completed(role);
      data.answers[q.id].score = 0;
      const summary = lib.summarizeInterview(role, data.answers, 2);
      const category = summary.categories.find((c) => c.id === q.category);
      const expectedReduction = q.criteria.length / category.max * category.weight;
      assert.ok(Math.abs(summary.total - (100 - expectedReduction)) < 1e-9, `${role}: ${q.id}`);
      assert.equal(summary.ready, true);
      assert.equal(lib.interviewSchema.safeParse(data).success, true);
    }
  }
  assert.equal(lib.interviewSchema.safeParse({ ...input(), version: 3 }).success, false);
  assert.equal(lib.interviewSchema.safeParse({ ...input(), answers: { "sql-1": { ...lib.emptyAnswer(), score: 5 } } }).success, false);
});

test("new question scores, notes and rubric snapshots persist for all applicable roles", async () => {
  for (const role of bank.interviewRoles) {
    const id = randomUUID();
    const data = { ...completed(role), decision: "pass", decisionReason: "ผ่านจากหลักฐานการสัมภาษณ์ครบทุกหมวด" };
    data.answers["docker-1"] = { ...data.answers["docker-1"], score: 1, note: "ไม่เคยใช้ แต่รับคำใบ้แล้วบอกเป้าหมายได้", hint: "partial", hintNote: "แนะนำให้ลองรัน image ของเว็บ" };
    const result = await actions.saveInterview({ id, revision: null }, data);
    assert.equal(result.success, true);
    const saved = await row(id);
    assert.equal(saved.document.version, 2);
    assert.equal(saved.document.answers["docker-1"].score, 1);
    assert.equal(saved.document.answers["docker-1"].hintNote, data.answers["docker-1"].hintNote);
    assert.equal(saved.question_snapshot.some((q) => q.id === "sql-1"), role !== "frontend");
    assert.equal(saved.question_snapshot.find((q) => q.id === "team-6").criteria.length, 4);
    assert.equal(Number(saved.score), Number(lib.summarizeInterview(role, data.answers, 2).total.toFixed(2)));
  }
});

test("version 1 history retains original totals, completion, decisions and snapshots on reopen and save", async () => {
  for (const role of bank.interviewRoles) {
    const id = randomUUID();
    const data = { ...completed(role, 1, 1), decision: "pass", decisionReason: "บันทึกผลตามชุดคำถามเดิมและหลักฐานเดิม" };
    data.answers["program-1"].score = 0;
    const summary = lib.summarizeInterview(role, data.answers, 1);
    assert.equal(summary.count, role === "fullstack" ? 27 : 29);
    assert.equal(summary.total, 96);
    assert.equal(summary.ready, true);
    assert.equal(lib.interviewSchema.safeParse(data).success, true);
    assert.equal(lib.interviewSchema.safeParse({ ...data, answers: { ...data.answers, "docker-1": { ...lib.emptyAnswer(), score: 1 } } }).success, false);
    const first = await actions.saveInterview({ id, revision: null }, data);
    assert.equal(first.success, true);
    const original = await row(id);
    const result = await actions.saveInterview({ id, revision: first.revision }, { ...original.document, concerns: "แก้เฉพาะข้อความประกอบ" });
    assert.equal(result.success, true);
    const saved = await row(id);
    assert.equal(saved.document.version, 1);
    assert.equal(Number(saved.score), 96);
    assert.equal(saved.decision, "pass");
    assert.deepEqual(saved.question_snapshot, original.question_snapshot);
    assert.ok(!saved.question_snapshot.some((q) => q.id === "docker-1"));
  }
});

test("only drafts can upgrade, retaining answers; version downgrades and direct final-result upgrades are rejected", async () => {
  const id = randomUUID();
  const original = { ...completed("backend", 1, 1), decision: "pass", decisionReason: "สรุปผลเดิมจากหลักฐานที่บันทึกไว้" };
  let saved = await actions.saveInterview({ id, revision: null }, original);
  assert.equal(saved.success, true);
  const newer = { ...completed("backend"), decision: "pass", decisionReason: original.decisionReason };
  assert.equal((await actions.saveInterview({ id, revision: saved.revision }, newer)).success, false);
  assert.equal((await actions.saveInterview({ id, revision: saved.revision }, { ...original, version: 2, decision: "pending" })).success, false);
  assert.equal((await row(id)).document.version, 1);
  saved = await actions.saveInterview({ id, revision: saved.revision }, { ...original, decision: "pending" });
  assert.equal(saved.success, true);
  assert.equal((await actions.saveInterview({ id, revision: saved.revision }, newer)).success, false);
  const upgraded = { ...original, version: 2, decision: "pending" };
  saved = await actions.saveInterview({ id, revision: saved.revision }, upgraded);
  assert.equal(saved.success, true);
  const afterUpgrade = await row(id);
  assert.equal(afterUpgrade.document.version, 2);
  assert.deepEqual(afterUpgrade.document.answers, JSON.parse(JSON.stringify(original.answers)));
  assert.equal(afterUpgrade.score, null);
  assert.equal(lib.summarizeInterview("backend", afterUpgrade.document.answers, 2).ready, false);
  assert.equal((await actions.saveInterview({ id, revision: saved.revision }, { ...original, decision: "pending" })).success, false);
  const final = await actions.saveInterview({ id, revision: saved.revision }, newer);
  assert.equal(final.success, true);
  assert.equal((await row(id)).decision, "pass");
  assert.equal(Number((await row(id)).score), 100);
});

test("old scorecards render their own question version and only show upgrade for drafts", () => {
  const { InterviewForm } = load("src/app/dashboard/interviews/interview-form.tsx", {
    "next/navigation": { useRouter: () => ({}) },
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children), __esModule: true },
    "@/lib/interview-questions": bank, "@/lib/interviews": lib,
    "./actions": {}, "./interviews.module.css": {},
  });
  const data = completed("backend", 1, 1);
  const render = (initial) => renderToStaticMarkup(React.createElement(InterviewForm, { id: randomUUID(), initial, initialRevision: randomUUID() }));
  const draft = render(data);
  assert.match(draft, /ชุดคำถามรุ่น 1/);
  assert.match(draft, /เกณฑ์รุ่น 1/);
  assert.match(draft, /เพิ่มคำถามชุดใหม่ในฉบับร่างนี้/);
  assert.doesNotMatch(draft, /Docker คืออะไร/);
  const final = render({ ...data, decision: "pass" });
  assert.doesNotMatch(final, /เพิ่มคำถามชุดใหม่ในฉบับร่างนี้/);
  assert.match(final, /100\.0/);
});

async function currentSet(role) {
  const result = await setsData.getInterviewQuestionSets();
  assert.equal(result.available, true);
  return result.sets.find((set) => set.role === role);
}
function customInput(set, complete = false) {
  const value = { ...lib.newInterview("กรรมการ", "2026-09-24", set), candidateName: "ผู้สมัครชุดแก้ไข" };
  if (complete) value.answers = Object.fromEntries(set.questions.map((q) => [q.id, { ...lib.emptyAnswer(), score: q.maxScore, note: "อธิบายและยกตัวอย่างได้ครบ" }]));
  return value;
}

test("editable banks seed separate role sets and restrict writes to the authorized RPC", async () => {
  for (const role of bank.interviewRoles) {
    const set = await currentSet(role);
    assert.equal(set.questions.length, bank.questionsForRole(role, 2).length);
    assert.ok(set.questions.every((q) => q.maxScore === q.criteria.length && !q.role && !q.roles));
    assert.equal(setsLib.questionSetSchema.safeParse(set).success, true);
  }
  const { rows } = await db.query(`SELECT
    has_table_privilege('anon','app_interview_question_sets','SELECT') AS public_read,
    has_table_privilege('authenticated','app_interview_question_sets','UPDATE') AS browser_write,
    has_table_privilege('service_role','app_interview_question_sets','UPDATE') AS direct_write,
    has_table_privilege('service_role','app_interview_question_sets','SELECT') AS server_read,
    has_function_privilege('authenticated','save_interview_question_set(text,uuid,jsonb,integer)','EXECUTE') AS browser_rpc,
    has_function_privilege('service_role','save_interview_question_set(text,uuid,jsonb,integer)','EXECUTE') AS server_rpc`);
  assert.deepEqual(rows[0], { public_read: false, browser_write: false, direct_write: false, server_read: true, browser_rpc: false, server_rpc: true });
});

test("editing, adding, deleting and ordering questions affects only the chosen role and survives migration reruns", async () => {
  const frontend = await currentSet("frontend"), backend = await currentSet("backend"), fullstack = await currentSet("fullstack");
  const questions = frontend.questions.filter((q) => q.id !== "fe-8");
  questions[0] = { ...questions[0], title: "เล่าผลงาน Frontend ที่ออกแบบเอง", maxScore: 10, answer: "คำตอบใหม่เฉพาะสาย Frontend" };
  const extra = { ...questions.find((q) => q.id === "fe-1"), id: randomUUID(), title: "คำถาม Frontend เพิ่มใหม่", maxScore: 8 };
  questions.unshift(extra);
  const result = await setActions.saveInterviewQuestionSet({ role: "frontend", revision: frontend.id, questions });
  assert.equal(result.success, true);
  assert.notEqual(result.set.id, frontend.id);
  assert.equal((await currentSet("frontend")).questions[0].id, extra.id);
  assert.equal((await currentSet("frontend")).questions[1].maxScore, 10);
  assert.ok(!(await currentSet("frontend")).questions.some((q) => q.id === "fe-8"));
  assert.deepEqual(await currentSet("backend"), backend);
  assert.deepEqual(await currentSet("fullstack"), fullstack);
  assert.deepEqual(await setsData.getInterviewQuestionSet(frontend.id), frontend);
  await db.exec(setsMigration);
  assert.equal((await currentSet("frontend")).id, result.set.id);
  assert.deepEqual((await currentSet("frontend")).questions, result.set.questions);
  assert.equal((await setActions.saveInterviewQuestionSet({ role: "frontend", revision: frontend.id, questions })).success, false);
  assert.equal((await currentSet("frontend")).id, result.set.id);
});

test("editor rejects invalid scores, duplicate IDs, empty categories and missing core questions before persistence", async () => {
  const set = await currentSet("backend");
  const invalid = [
    set.questions.map((q, i) => i ? q : { ...q, maxScore: 0 }),
    set.questions.map((q, i) => i ? q : { ...q, maxScore: 21 }),
    set.questions.map((q, i) => i ? q : { ...q, maxScore: 1.5 }),
    set.questions.map((q, i) => i ? q : { ...q, title: " " }),
    [...set.questions, set.questions[0]],
    set.questions.filter((q) => q.category !== "project"),
    set.questions.map((q) => ({ ...q, essential: false })),
    set.questions.map((q, i) => i ? q : { ...q, role: "frontend" }),
  ];
  calls = 0;
  for (const questions of invalid) assert.equal((await setActions.saveInterviewQuestionSet({ role: set.role, revision: set.id, questions })).success, false);
  assert.equal(calls, 0);
});

test("question editing checks login and page access, and failed RPCs preserve the current set", async () => {
  const set = await currentSet("backend");
  const payload = { role: set.role, revision: set.id, questions: set.questions };
  calls = 0; actor = null;
  await assert.rejects(setActions.saveInterviewQuestionSet(payload), /Login required/);
  actor = { id: 1, role: "normal" }; allowed = false;
  assert.equal((await setActions.saveInterviewQuestionSet(payload)).success, false);
  assert.equal(calls, 0);
  allowed = true;
  for (const code of ["42P01", "throw"]) {
    failure = code;
    assert.equal((await setActions.saveInterviewQuestionSet(payload)).success, false);
    assert.equal((await setsData.getInterviewQuestionSets()).available, false);
  }
  failure = null;
  actor = { id: 99999, role: "normal" };
  assert.equal((await setActions.saveInterviewQuestionSet(payload)).success, false);
  assert.deepEqual(await currentSet("backend"), set);
  assert.equal((await db.query("SELECT count(*) FROM app_interview_question_sets WHERE role='backend'")).rows[0].count, 1);
});

test("custom maximum scores determine validation, totals, saved results and the printable scorecard", async () => {
  const set = await currentSet("frontend");
  const questions = set.questions.map((q) => q.id === "project-1" ? { ...q, maxScore: 20 } : q.id === "fe-1" ? { ...q, maxScore: 10 } : q);
  const published = await setActions.saveInterviewQuestionSet({ role: "frontend", revision: set.id, questions });
  assert.equal(published.success, true);
  const latest = published.set;
  const data = customInput(latest, true);
  assert.equal(data.version, 3);
  assert.equal(lib.summarizeInterview(data.role, data.answers, 3, latest.questions).total, 100);
  data.answers["project-1"].score = 10;
  data.answers["fe-1"].score = 5;
  const summary = lib.summarizeInterview(data.role, data.answers, 3, latest.questions);
  assert.ok(Math.abs(summary.total - (100 - 2.5 - 5 / 37 * 30)) < 1e-9);
  assert.equal(lib.createInterviewSchema(latest.questions).safeParse(data).success, true);
  const id = randomUUID();
  const result = await actions.saveInterview({ id, revision: null }, { ...data, decision: "pass", decisionReason: "มีหลักฐานครบตามเกณฑ์ที่กำหนดใหม่" });
  assert.equal(result.success, true);
  const stored = await row(id);
  assert.equal(Number(stored.score), Number(summary.total.toFixed(2)));
  assert.equal(stored.question_snapshot.find((q) => q.id === "project-1").maxScore, 20);
  const { InterviewForm } = load("src/app/dashboard/interviews/interview-form.tsx", {
    "next/navigation": { useRouter: () => ({}) },
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children), __esModule: true },
    "@/lib/interview-questions": bank, "@/lib/interviews": lib,
    "./actions": {}, "./interviews.module.css": {},
  });
  const markup = renderToStaticMarkup(React.createElement(InterviewForm, { id, initial: stored.document, initialRevision: stored.revision, initialQuestions: stored.question_snapshot, questionSets: [latest] }));
  assert.match(markup, /value="20"/);
  assert.match(markup, /10\/20/);
  assert.match(markup, /5\/10/);
});

test("editing the live bank cannot alter an existing interview or an interview already opened on an older revision", async () => {
  const oldSet = await currentSet("backend");
  const data = customInput(oldSet, true);
  data.answers["be-6"].score = 1;
  const id = randomUUID();
  const first = await actions.saveInterview({ id, revision: null }, data);
  assert.equal(first.success, true);
  const before = await row(id);
  const questions = oldSet.questions.filter((q) => q.id !== "be-6").map((q) => q.id === "be-1" ? { ...q, maxScore: 20, title: "REST API ที่เปลี่ยนคำถามแล้ว" } : q);
  const edited = await setActions.saveInterviewQuestionSet({ role: "backend", revision: oldSet.id, questions });
  assert.equal(edited.success, true);
  assert.equal((await actions.saveInterview({ id, revision: first.revision }, { ...data, questionSetId: edited.set.id })).success, false);
  const update = await actions.saveInterview({ id, revision: first.revision }, { ...data, concerns: "เพิ่มข้อความเท่านั้น" });
  assert.equal(update.success, true);
  const after = await row(id);
  assert.deepEqual(after.question_snapshot, before.question_snapshot);
  assert.equal(after.score, before.score);
  assert.equal(after.document.answers["be-6"].score, 1);
  const openedEarlierId = randomUUID();
  assert.equal((await actions.saveInterview({ id: openedEarlierId, revision: null }, data)).success, true);
  assert.equal((await row(openedEarlierId)).score, before.score);
  const newId = randomUUID();
  assert.equal((await actions.saveInterview({ id: newId, revision: null }, customInput(edited.set, true))).success, true);
  assert.equal((await row(newId)).question_snapshot.some((q) => q.id === "be-6"), false);
});

test("clients cannot use another role's bank, forge question maxima, or swap a finalized interview's role", async () => {
  const frontend = await currentSet("frontend"), backend = await currentSet("backend");
  const data = customInput(frontend, true);
  assert.equal((await actions.saveInterview({ id: randomUUID(), revision: null }, { ...data, role: "backend" })).success, false);
  const forged = { ...data, answers: { ...data.answers, "fe-1": { ...lib.emptyAnswer(), score: 20 } }, question_snapshot: frontend.questions.map((q) => ({ ...q, maxScore: 20 })) };
  assert.equal((await actions.saveInterview({ id: randomUUID(), revision: null }, forged)).success, false);
  const id = randomUUID();
  const final = await actions.saveInterview({ id, revision: null }, { ...data, decision: "pass", decisionReason: "ผ่านจากการประเมินตามคำถาม Frontend" });
  assert.equal(final.success, true);
  assert.equal((await actions.saveInterview({ id, revision: final.revision }, customInput(backend))).success, false);
  const draft = await actions.saveInterview({ id, revision: final.revision }, data);
  assert.equal(draft.success, true);
  assert.equal((await actions.saveInterview({ id, revision: draft.revision }, customInput(backend))).success, true);
  assert.equal((await row(id)).role, "backend");
  assert.equal((await row(id)).score, null);
  assert.ok(!(await row(id)).question_snapshot.some((q) => q.id === "fe-1"));
});

test("question editor renders independent role controls, editable maxima and the Frontend bank initially", async () => {
  const { QuestionSetEditor } = load("src/app/dashboard/interviews/questions/question-set-editor.tsx", {
    "@/lib/interview-questions": bank, "./actions": {},
    "../interviews.module.css": {}, "./question-set-editor.module.css": {},
  });
  const sets = (await setsData.getInterviewQuestionSets()).sets;
  const html = renderToStaticMarkup(React.createElement(QuestionSetEditor, { initialSets: sets }));
  assert.match(html, /Frontend/); assert.match(html, /Backend/); assert.match(html, /Full Stack/);
  assert.match(html, /คะแนนเต็มข้อนี้/);
  assert.match(html, /type="number"[^>]*min="1"[^>]*max="20"/);
  assert.match(html, /let, const และ var/);
  assert.doesNotMatch(html, /INNER JOIN กับ LEFT JOIN/);
});
