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

function actionFixture() {
  const writes = [];
  const notifications = [];
  const task = { id: 1, project_id: 1, assignee_id: 1, status: "todo", images_b64: [] };
  const mocks = {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect: (url) => { throw new Error(`REDIRECT:${url}`); } },
    "@/lib/auth": { requireUser: async () => ({ id: 1, name: "Tester" }) },
    "@/lib/project-tasks": {
      canAccessProject: async () => true,
      canEditProjectTask: () => true,
      isProjectMember: async () => true,
      getProjectTask: async () => task,
    },
    "@/lib/discord": { sendProjectTaskToDiscord: async (payload) => {
      notifications.push(payload);
      return "https://discord.com/channels/1/2/3";
    } },
    "@/lib/supabase": { getSupabaseAdmin: () => ({ from: () => ({
      insert: (data) => {
        writes.push(data);
        return { select: () => ({ single: async () => ({ data: { id: 1 }, error: null }) }) };
      },
      update: (data) => {
        writes.push(data);
        return { eq: async () => ({ error: null }) };
      },
      select: () => ({ eq: () => ({ single: async () => ({ data: { name: "Test" } }) }) }),
    }) }) },
  };
  const compiled = ts.transpileModule(read("src/app/project-task-actions.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const loadedModule = { exports: {} };
  vm.runInNewContext(compiled.outputText, {
    module: loadedModule, exports: loadedModule.exports, File,
    require: (name) => mocks[name] ?? require(name),
  });
  const form = new FormData();
  for (const [key, value] of Object.entries({
    project_id: "1", case_code: "DEFECT-1", work_type: "defect",
    priority: "medium", assignee_id: "1", status: "todo",
  })) form.set(key, value);
  return { actions: loadedModule.exports, form, writes, notifications };
}

for (const mode of ["create", "update"]) {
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
