import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";

const require = createRequire(import.meta.url);
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("migration adds Defect for inserts and updates, preserves existing types and is repeatable", async () => {
  const db = new PGlite();
  try {
    await db.exec(read("supabase/schema.sql"));
    await db.exec(read("supabase/migrations/002_team_worklog.sql"));
    await db.exec(read("supabase/migrations/010_project_tasks.sql"));
    await db.exec(read("supabase/migrations/012_add_project_task_work_type.sql"));
    await db.exec(`
      INSERT INTO app_users (id,name,username,email,password_hash,updated_at)
        VALUES (1,'Tester','tester','test@example.com','test',now());
      INSERT INTO app_projects (id,name,created_by) VALUES (1,'Test',1);
      INSERT INTO app_project_tasks (project_id,case_code,assignee_id,created_by)
        VALUES (1,'existing',1,1);
    `);
    await assert.rejects(db.exec("UPDATE app_project_tasks SET work_type='defect'"), { code: "23514" });
    await db.exec(read("supabase/migrations/021_add_defect_work_type.sql"));
    await db.exec(read("supabase/migrations/021_add_defect_work_type.sql"));
    for (const type of ["feature", "fix_code", "edit_data", "optimize", "etc", "defect"]) {
      await db.query(
        "INSERT INTO app_project_tasks (project_id,case_code,work_type,assignee_id,created_by) VALUES (1,$1,$1,1,1)",
        [type],
      );
    }
    await db.exec("UPDATE app_project_tasks SET work_type='defect' WHERE case_code='existing'");
    const result = await db.query("SELECT count(*)::int AS total FROM app_project_tasks WHERE work_type='defect'");
    assert.equal(result.rows[0].total, 2);
    await assert.rejects(db.exec("UPDATE app_project_tasks SET work_type='invalid'"), { code: "23514" });
  } finally {
    await db.close();
  }
});

function actionFixture({ deniedMember = null, editable = true, accessible = true, discordFails = false, saveFails = false, status = "todo" } = {}) {
  const writes = [];
  const notifications = [];
  const task = { id: 1, project_id: 1, case_code: "DEFECT-1", work_type: "defect", priority: "medium", assignees: [{ user_id: 1 }], note: "Original note", additional_details: "Existing details", status, images_b64: [] };
  const mocks = {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect: (url) => { throw new Error(`REDIRECT:${url}`); } },
    "@/lib/auth": { requireUser: async () => ({ id: 1, name: "Tester" }) },
    "@/lib/project-tasks": {
      canAccessProject: async () => accessible,
      canEditProjectTask: () => editable,
      isProjectMember: async (_projectId, id) => id !== deniedMember,
      getProjectTask: async () => task,
    },
    "@/lib/discord": { sendProjectTaskToDiscord: async (payload) => {
      notifications.push(payload);
      if (discordFails) throw new Error("Discord unavailable");
      return "https://discord.com/channels/1/2/3";
    } },
    "@/lib/supabase": { getSupabaseAdmin: () => ({
      rpc: async (_name, data) => {
        writes.push({ ...data.p_task, assignee_ids: data.p_assignee_ids });
        return { data: saveFails ? null : 1, error: saveFails ? { code: "fail" } : null };
      },
      from: () => ({
      update: (data) => {
        writes.push(data);
        const chain = { error: null, eq: () => chain, select: () => ({ maybeSingle: async () => ({ data: saveFails ? null : { id: 1 }, error: null }) }) };
        return chain;
      },
      select: () => ({
        eq: () => ({ single: async () => ({ data: { name: "Test" } }) }),
        in: (_key, ids) => ({ order: async () => ({ data: ids.map((id) => ({ name: `User ${id}`, discord_user_id: null })), error: null }) }),
      }),
    }) }) },
  };
  const compiled = ts.transpileModule(read("src/app/project-task-actions.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const loadedModule = { exports: {} };
  vm.runInNewContext(compiled.outputText, {
    module: loadedModule, exports: loadedModule.exports, File, FormData,
    require: (name) => mocks[name] ?? require(name),
  });
  const form = new FormData();
  for (const [key, value] of Object.entries({
    project_id: "1", case_code: "DEFECT-1", work_type: "defect",
    priority: "medium", assignee_ids: "1", status: "todo",
  })) form.set(key, value);
  return { actions: loadedModule.exports, form, writes, notifications };
}

test("inline edit returns without redirect and keeps Discord failures distinct from save failures", async () => {
  for (const options of [{}, { discordFails: true }, { saveFails: true }, { editable: false }, { deniedMember: 1 }]) {
    const { actions, form, writes, notifications } = actionFixture(options);
    const result = await actions.updateProjectTaskInline(1, form);
    const saved = !options.saveFails && options.editable !== false && !options.deniedMember;
    assert.equal(result.saved, saved);
    assert.equal(!!result.warning, !!options.discordFails);
    assert.equal(!!result.error, !saved);
    if (options.editable === false || options.deniedMember) assert.equal(writes.length, 0);
    if (!saved) assert.equal(notifications.length, 0);
  }
});

test("quick close changes only status and resolution details, preserving notes and assignees", async () => {
  const { actions, writes, notifications } = actionFixture();
  const form = new FormData();
  form.set("additional_details", "แก้ไขและตรวจสอบแล้ว");
  form.set("note", "Must not overwrite");
  form.set("assignee_ids", "999");
  const result = await actions.closeProjectTaskInline(1, form);
  assert.equal(result.saved, true);
  assert.deepEqual(JSON.parse(JSON.stringify(writes[0])), { status: "done", additional_details: "แก้ไขและตรวจสอบแล้ว" });
  assert.equal(notifications[0].previousStatus, "todo");
  assert.equal(notifications[0].status, "done");
  assert.equal(notifications[0].note, "Original note");
  assert.equal(notifications[0].assignees[0].name, "User 1");
});

test("quick close enforces permissions, validates details and handles failed saves and Discord", async () => {
  for (const options of [{ editable: false }, { accessible: false }, { status: "done" }, { saveFails: true }, { tooLong: true }, { discordFails: true }]) {
    const { actions, writes, notifications } = actionFixture(options);
    const form = new FormData();
    form.set("additional_details", options.tooLong ? "x".repeat(10001) : "Resolved");
    const result = await actions.closeProjectTaskInline(1, form);
    assert.equal(result.saved, !!options.discordFails);
    if (options.discordFails) assert.match(result.warning, /ปิดเคสแล้ว/);
    else {
      assert.ok(result.error);
      assert.equal(notifications.length, 0);
      if (!options.saveFails) assert.equal(writes.length, 0);
    }
  }
});

for (const mode of ["create", "update"]) {
  test(`${mode} saves all assignees once and includes every name in Discord`, async () => {
    const { actions, form, writes, notifications } = actionFixture();
    form.append("assignee_ids", "2");
    form.append("assignee_ids", "1");
    await assert.rejects(
      mode === "create" ? actions.createProjectTask(form) : actions.updateProjectTask(1, form),
      /REDIRECT:.*[?&]success=/,
    );
    assert.deepEqual(Array.from(writes[0].assignee_ids), [1, 2]);
    assert.deepEqual(Array.from(notifications[0].assignees, (a) => a.name), ["User 1", "User 2"]);
  });

  test(`${mode} allows no assignees and rejects any nonmember or invalid ID`, async () => {
    for (const value of [null, "2", "invalid"]) {
      const { actions, form, writes } = actionFixture({ deniedMember: 2 });
      form.delete("assignee_ids");
      if (value !== null) form.set("assignee_ids", value);
      await assert.rejects(
        mode === "create" ? actions.createProjectTask(form) : actions.updateProjectTask(1, form),
        value === null ? /REDIRECT:.*[?&]success=/ : /REDIRECT:.*[?&]error=/,
      );
      assert.equal(writes.length > 0, value === null);
      if (value === null) assert.equal(writes[0].assignee_ids.length, 0);
    }
  });

  test(`${mode} action accepts Defect, saves its value and passes it to Discord`, async () => {
    const { actions, form, writes, notifications } = actionFixture();
    await assert.rejects(
      mode === "create" ? actions.createProjectTask(form) : actions.updateProjectTask(1, form),
      /REDIRECT:.*[?&]success=/,
    );
    assert.equal(writes[0].work_type, "defect");
    assert.equal(notifications[0].workType, "defect");
  });

  test(`${mode} action still rejects unknown work types without saving or notifying`, async () => {
    const { actions, form, writes, notifications } = actionFixture();
    form.set("work_type", "invalid");
    await assert.rejects(
      mode === "create" ? actions.createProjectTask(form) : actions.updateProjectTask(1, form),
      /REDIRECT:.*[?&]error=/,
    );
    assert.equal(writes.length, 0);
    assert.equal(notifications.length, 0);
  });
}
