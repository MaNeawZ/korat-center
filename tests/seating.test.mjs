import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { after, before, beforeEach, test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const migration = readFileSync(
  new URL("../supabase/migrations/023_seating_plan.sql", import.meta.url),
  "utf8",
);
const require = createRequire(import.meta.url);
let actor = { id: 1, username: "test", role: "hr" };
let allowed = true;
let calls = 0;
function loadTS(path, mocks = {}) {
  const source = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const loadedModule = { exports: {} };
  vm.runInNewContext(compiled.outputText, {
    module: loadedModule,
    exports: loadedModule.exports,
    require: (name) => mocks[name] ?? require(name),
  });
  return loadedModule.exports;
}
const actions = loadTS("src/app/dashboard/seating/actions.ts", {
  "next/cache": { revalidatePath() {} },
  "@/lib/auth": {
    requireUser: async () => {
      if (!actor) throw new Error("Login required");
      return actor;
    },
  },
  "@/lib/access": loadTS("src/lib/access.ts"),
  "@/lib/page-access": { hasPageAccess: async () => allowed },
  "@/lib/supabase": {
    getSupabaseAdmin: () => ({
      rpc: async (name, p) => {
        calls++;
        const values =
          name === "save_seat_assignment"
            ? [
                p.p_zone,
                p.p_number,
                p.p_name,
                p.p_employee,
                p.p_note,
                p.p_revision,
                p.p_clear,
              ]
            : [p.p_zone, p.p_name, p.p_count, p.p_revision];
        const result = await db.query(
          `SELECT public.${name}(${values.map((_, i) => `$${i + 1}`).join(",")}) AS result`,
          values,
        );
        return { data: result.rows[0].result, error: null };
      },
    }),
  },
});
const input = (overrides = {}) => ({
  zone: "A",
  number: 1,
  name: "ทดสอบ ที่นั่ง",
  employeeId: null,
  note: "ทีมทดสอบ",
  revision: null,
  clear: false,
  ...overrides,
});
const seat = async (zone = "A", number = 1) =>
  (
    await db.query(
      "SELECT * FROM app_seat_assignments WHERE zone_id=$1 AND seat_number=$2",
      [zone, number],
    )
  ).rows[0];
const zone = async (id = "A") =>
  (await db.query("SELECT * FROM app_seating_zones WHERE id=$1", [id])).rows[0];

before(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE app_employees (id varchar(100) PRIMARY KEY, first_name text, last_name text, status text);
    INSERT INTO app_employees VALUES ('E1','สมชาย','ทดสอบ','active'), ('E2','สมหญิง','ทดสอบ','resigned');
    CREATE TABLE app_role_page_permissions (role text, page_key text, can_view boolean, PRIMARY KEY(role,page_key));
    CREATE TABLE app_user_page_permissions (user_id integer, page_key text, can_view boolean, PRIMARY KEY(user_id,page_key));
    INSERT INTO app_role_page_permissions VALUES ('hr','employees',true), ('normal','employees',false);
    INSERT INTO app_user_page_permissions VALUES (1,'employees',false);`);
  await db.exec(migration);
});
beforeEach(async () => {
  await db.exec(
    "TRUNCATE app_seat_assignments; UPDATE app_seating_zones SET seat_count=CASE id WHEN 'A' THEN 68 WHEN 'B' THEN 51 ELSE 20 END, revision=gen_random_uuid()",
  );
  actor = { id: 1, username: "test", role: "hr" };
  allowed = true;
  calls = 0;
});
after(() => db.close());

test("creates exactly three zones with 139 seats and preserves permissions on rerun", async () => {
  await db.exec(migration);
  assert.deepEqual(
    (await db.query("SELECT id,seat_count FROM app_seating_zones ORDER BY id"))
      .rows,
    [
      { id: "A", seat_count: 68 },
      { id: "B", seat_count: 51 },
      { id: "C", seat_count: 20 },
    ],
  );
  assert.equal(
    (
      await db.query(
        "SELECT can_view FROM app_user_page_permissions WHERE page_key='seating'",
      )
    ).rows[0].can_view,
    false,
  );
  assert.equal(
    (
      await db.query(
        "SELECT can_view FROM app_role_page_permissions WHERE page_key='seating' AND role='hr'",
      )
    ).rows[0].can_view,
    true,
  );
});

test("saves a name, edits notes, rejects stale writes and clears only the expected occupant", async () => {
  assert.equal((await actions.saveSeat(input())).success, true);
  const first = await seat();
  assert.equal(first.occupant_name, "ทดสอบ ที่นั่ง");
  assert.equal(
    (
      await actions.saveSeat(
        input({ revision: first.revision, note: "หมายเหตุใหม่" }),
      )
    ).success,
    true,
  );
  const updated = await seat();
  assert.notEqual(updated.revision, first.revision);
  assert.equal(updated.note, "หมายเหตุใหม่");
  assert.equal(
    (await actions.saveSeat(input({ revision: first.revision, clear: true })))
      .success,
    false,
  );
  assert.equal((await actions.saveSeat(input())).success, false);
  assert.equal((await seat()).note, "หมายเหตุใหม่");
  assert.equal(
    (await actions.saveSeat(input({ revision: updated.revision, clear: true })))
      .success,
    true,
  );
  assert.equal(await seat(), undefined);
});

test("uses the employee's stored name and prevents duplicate or inactive employee assignments", async () => {
  assert.equal(
    (
      await actions.saveSeat(
        input({ employeeId: "E1", name: "untrusted name" }),
      )
    ).success,
    true,
  );
  assert.equal((await seat()).occupant_name, "สมชาย ทดสอบ");
  assert.equal(
    (await actions.saveSeat(input({ zone: "B", employeeId: "E1" }))).success,
    false,
  );
  assert.equal(await seat("B"), undefined);
  for (const employeeId of ["E2", "missing"])
    assert.equal(
      (await actions.saveSeat(input({ number: 2, employeeId }))).success,
      false,
    );
  const original = await seat();
  await actions.saveSeat(input({ revision: original.revision, clear: true }));
  assert.equal(
    (await actions.saveSeat(input({ zone: "C", employeeId: "E1" }))).success,
    true,
  );
});

test("resizing protects occupied seats, validates boundaries and rejects stale zone settings", async () => {
  await actions.saveSeat(input({ number: 68 }));
  const original = await zone();
  const settings = {
    zone: "A",
    name: "ทีม A",
    count: 67,
    revision: original.revision,
  };
  assert.equal((await actions.saveZone(settings)).success, false);
  assert.equal((await zone()).seat_count, 68);
  assert.equal((await actions.saveSeat(input({ number: 69 }))).success, false);
  assert.equal(
    (await actions.saveZone({ ...settings, count: 70 })).success,
    true,
  );
  assert.equal(
    (await actions.saveZone({ ...settings, count: 71 })).success,
    false,
  );
  assert.equal((await actions.saveSeat(input({ number: 70 }))).success, true);
  for (const count of [0, 201, 1.5])
    assert.equal(
      (await actions.saveZone({ ...settings, count })).success,
      false,
    );
});

test("actions enforce login, page access and editor roles before any mutation", async () => {
  for (const role of ["normal", "admin"]) {
    actor.role = role;
    assert.equal((await actions.saveSeat(input())).success, false);
    assert.equal((await actions.saveZone({})).success, false);
  }
  actor.role = "hr";
  allowed = false;
  assert.equal((await actions.saveSeat(input())).success, false);
  assert.equal((await actions.saveZone({})).success, false);
  actor = null;
  await assert.rejects(() => actions.saveSeat(input()), /Login required/);
  assert.equal(calls, 0);
});

test("malformed input never reaches the database", async () => {
  for (const value of [
    null,
    {},
    input({ zone: "D" }),
    input({ number: 0 }),
    input({ name: "  " }),
    input({ revision: "fake" }),
    input({ note: "x".repeat(501) }),
  ]) {
    assert.equal((await actions.saveSeat(value)).success, false);
  }
  assert.equal(calls, 0);
});

test("client database roles cannot bypass server authorization", async () => {
  for (const role of ["anon", "authenticated"]) {
    const result = await db.query(
      "SELECT has_table_privilege($1,'app_seat_assignments','INSERT') AS table_access, has_function_privilege($1,'save_seat_assignment(text,integer,text,text,text,uuid,boolean)','EXECUTE') AS rpc_access",
      [role],
    );
    assert.deepEqual(result.rows[0], {
      table_access: false,
      rpc_access: false,
    });
  }
});
