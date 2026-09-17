import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const read = (path) => readFileSync(new URL(`../supabase/${path}`, import.meta.url), "utf8");

test("case resolution details survive saves independently of notes", async () => {
  const db = new PGlite();
  try {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
    for (const file of ["schema.sql", "migrations/002_team_worklog.sql", "migrations/010_project_tasks.sql", "migrations/012_add_project_task_work_type.sql", "migrations/018_unassigned_project_tasks.sql", "migrations/024_multiple_task_assignees.sql"]) {
      await db.exec(read(file));
    }
    await db.exec(`
      INSERT INTO app_users (id,name,username,email,password_hash,updated_at)
        VALUES (1,'One','one','one@example.com','test',now());
      INSERT INTO app_projects(id,name,created_by) VALUES (1,'First',1);
      INSERT INTO app_project_tasks(project_id,case_code,note,created_by)
        VALUES (1,'existing','Original note',1);
    `);
    const migration = read("migrations/026_project_task_additional_details.sql");
    await db.exec(migration);
    await db.exec(migration);
    const get = async (id) => (await db.query(
      "SELECT note, additional_details FROM app_project_tasks WHERE id=$1", [id],
    )).rows[0];
    const save = async (id, task) => (await db.query(
      "SELECT save_project_task($1,$2::jsonb,ARRAY[]::integer[]) AS id", [id, JSON.stringify(task)],
    )).rows[0].id;
    assert.deepEqual(await get(1), { note: "Original note", additional_details: null });
    const details = "แก้ไขข้อมูลเคส\nตรวจสอบผลเรียบร้อย";
    const id = await save(null, {
      project_id: 1, case_code: "NEW", work_type: "fix_code", priority: "medium",
      status: "todo", created_by: 1, note: "Issue", additional_details: details,
    });
    assert.deepEqual(await get(id), { note: "Issue", additional_details: details });
    await save(1, { additional_details: details });
    await save(1, { status: "done" });
    assert.deepEqual(await get(1), { note: "Original note", additional_details: details });
    await save(1, { additional_details: null });
    assert.deepEqual(await get(1), { note: "Original note", additional_details: null });
  } finally {
    await db.close();
  }
});
