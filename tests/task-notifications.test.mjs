import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";

const require = createRequire(import.meta.url);
function loadTS(path, mocks) {
  const source = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const loadedModule = { exports: {} };
  vm.runInNewContext(compiled.outputText, {
    module: loadedModule, exports: loadedModule.exports, Response,
    console: { error() {} },
    require: (name) => name === "server-only" ? {} : (mocks[name] ?? require(name)),
  });
  return loadedModule.exports;
}

const user = { id: 7, username: "member", role: "normal" };
function fixture() {
  const tasks = [
    { id: 1, assignee_id: 7, project_id: 10, status: "todo" },
    { id: 2, assignee_id: 7, project_id: 10, status: "in_progress" },
    { id: 3, assignee_id: 7, project_id: 10, status: "blocked" },
    { id: 4, assignee_id: 7, project_id: 10, status: "done" },
    { id: 5, assignee_id: 8, project_id: 10, status: "todo" },
    { id: 6, assignee_id: null, project_id: 10, status: "todo" },
    { id: 7, assignee_id: 7, project_id: 20, status: "todo" },
  ];
  const memberships = [{ user_id: 7, project_id: 10 }];
  let fails = false;
  // Exercise the real Supabase query builder against an isolated REST fixture.
  const db = createClient("https://test.supabase.co", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input) => {
      if (fails) return Response.json({ message: "Database unavailable" }, { status: 500 });
      const url = new URL(input);
      const rows = url.pathname.endsWith("app_project_members") ? memberships : tasks;
      const matches = rows.filter((row) => [...url.searchParams].every(([column, filter]) => {
        if (column === "select" || column === "order") return true;
        const dot = filter.indexOf(".");
        const op = filter.slice(0, dot), value = filter.slice(dot + 1);
        if (column === "app_project_task_assignees.user_id") {
          assert.equal(op, "eq");
          assert.match(url.searchParams.get("select"), /app_project_task_assignees!inner/);
          return (row.assignee_ids ?? (row.assignee_id === null ? [] : [row.assignee_id])).includes(Number(value));
        }
        if (op === "eq") return String(row[column]) === value;
        if (op === "neq") return String(row[column]) !== value;
        if (op === "in") return value.slice(1, -1).split(",").includes(String(row[column]));
        throw new Error(`Unexpected filter ${filter}`);
      }));
      return Response.json(matches);
    } },
  });
  const { getAssignedTaskNotifications, canEditProjectTask } = loadTS("src/lib/project-tasks.ts", {
    "@/lib/supabase": { getSupabaseAdmin: () => db },
    "@/lib/access": { isWorkspaceUser: (name) => name === "maneawz" },
  });
  return { tasks, memberships, getAssignedTaskNotifications, canEditProjectTask, fail: () => { fails = true; } };
}

test("additional assignees receive one notification and have editing rights", async () => {
  const f = fixture();
  f.tasks[4].assignee_ids = [8, 7];
  const notifications = await f.getAssignedTaskNotifications(user);
  assert.deepEqual(notifications.map((task) => task.id), [1, 2, 3, 5]);
  const task = { assignees: [{ user_id: 8 }, { user_id: 7 }] };
  assert.equal(f.canEditProjectTask(user, task), true);
  assert.equal(f.canEditProjectTask({ ...user, id: 9 }, task), false);
  assert.equal(f.canEditProjectTask({ ...user, id: 9, username: "maneawz" }, task), true);
  f.tasks[4].status = "done";
  assert.deepEqual((await f.getAssignedTaskNotifications(user)).map((task) => task.id), [1, 2, 3]);
});

test("only unfinished tasks assigned to the current user in accessible projects are returned", async () => {
  const f = fixture();
  const tasks = await f.getAssignedTaskNotifications(user);
  assert.deepEqual(tasks.map((task) => task.id), [1, 2, 3]);
});

test("Done, reassignment, deletion and reopening are reflected on the next request", async () => {
  const f = fixture();
  f.tasks[0].status = "done";
  f.tasks[1].assignee_id = 8;
  f.tasks.splice(2, 1);
  assert.equal((await f.getAssignedTaskNotifications(user)).length, 0);
  f.tasks[0].status = "todo";
  assert.deepEqual((await f.getAssignedTaskNotifications(user)).map((task) => task.id), [1]);
});

test("membership removal hides tasks, including for an admin", async () => {
  const f = fixture();
  f.memberships.length = 0;
  assert.equal((await f.getAssignedTaskNotifications({ ...user, role: "admin" })).length, 0);
});

test("workspace owner still only sees their own unfinished tasks", async () => {
  const f = fixture();
  assert.deepEqual(
    (await f.getAssignedTaskNotifications({ ...user, username: "maneawz" })).map((task) => task.id),
    [1, 2, 3, 7],
  );
});

test("database failures are surfaced instead of reported as an empty list", async () => {
  const f = fixture();
  f.fail();
  await assert.rejects(f.getAssignedTaskNotifications(user));
});

test("endpoint enforces session and page permissions and disables caching", async () => {
  for (const scenario of ["anonymous", "forbidden", "allowed", "failure"]) {
    let queried = false;
    const { GET } = loadTS("src/app/api/task-notifications/route.ts", {
      "@/lib/auth": { getSession: async () => scenario === "anonymous" ? null : user },
      "@/lib/page-access": { hasPageAccess: async () => scenario !== "forbidden" },
      "@/lib/project-tasks": { getAssignedTaskNotifications: async (actor) => {
        assert.equal(actor.id, user.id);
        queried = true;
        if (scenario === "failure") throw new Error("Database unavailable");
        return [{ id: 1, status: "todo" }];
      } },
    });
    const response = await GET();
    assert.equal(response.status, { anonymous: 401, forbidden: 403, allowed: 200, failure: 500 }[scenario]);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert.equal(queried, scenario === "allowed" || scenario === "failure");
    if (scenario === "allowed") assert.deepEqual(await response.json(), { tasks: [{ id: 1, status: "todo" }] });
  }
});
