import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const read = (path) => readFileSync(new URL(`../supabase/${path}`, import.meta.url), "utf8");

test("multiple assignees migrate safely and task saves are atomic", async () => {
  const db = new PGlite();
  try {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
    for (const file of ["schema.sql", "migrations/002_team_worklog.sql", "migrations/010_project_tasks.sql", "migrations/012_add_project_task_work_type.sql", "migrations/018_unassigned_project_tasks.sql", "migrations/021_add_defect_work_type.sql"]) {
      await db.exec(read(file));
    }
    await db.exec(`
      INSERT INTO app_users (id,name,username,email,password_hash,updated_at) VALUES
        (1,'One','one','one@example.com','test',now()),
        (2,'Two','two','two@example.com','test',now()),
        (3,'Other','other','other@example.com','test',now());
      INSERT INTO app_projects(id,name,created_by) VALUES (1,'First',1),(2,'Second',1);
      INSERT INTO app_project_members(project_id,user_id) VALUES (1,1),(1,2),(2,1);
      INSERT INTO app_project_tasks(project_id,case_code,assignee_id,created_by) VALUES
        (1,'existing',1,1),(1,'unassigned',NULL,1);
    `);
    const migration = read("migrations/024_multiple_task_assignees.sql");
    await db.exec(migration);
    await db.exec(migration);
    const assignees = async (id) => (await db.query(
      "SELECT user_id FROM app_project_task_assignees WHERE task_id=$1 ORDER BY user_id", [id],
    )).rows.map((r) => r.user_id);
    assert.deepEqual(await assignees(1), [1]);
    assert.deepEqual(await assignees(2), []);
    const save = async (id, task, ids) => (await db.query(
      "SELECT save_project_task($1,$2::jsonb,$3::integer[]) AS id", [id, JSON.stringify(task), ids],
    )).rows[0].id;

    const id = await save(null, {
      project_id: 1, case_code: "MULTI", work_type: "defect", priority: "medium", status: "todo", created_by: 1,
    }, [1, 2, 1]);
    assert.deepEqual(await assignees(id), [1, 2]);
    assert.equal((await db.query("SELECT work_type FROM app_project_tasks WHERE id=$1", [id])).rows[0].work_type, "defect");

    // A bad member, project move or invalid task field must retain the entire previous state.
    await assert.rejects(save(id, { case_code: "should-not-save" }, [1, 3]), /not a project member/);
    await assert.rejects(save(id, { project_id: 2 }, [1, 2]), /not a project member/);
    await assert.rejects(save(id, { status: "invalid" }, [2]), { code: "23514" });
    assert.deepEqual(await assignees(id), [1, 2]);
    assert.equal((await db.query("SELECT case_code FROM app_project_tasks WHERE id=$1", [id])).rows[0].case_code, "MULTI");

    // Force a failure after task UPDATE to check transaction rollback across both tables.
    await db.exec(`
      CREATE FUNCTION fail_assignee_write() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Simulated assignee insert failure'; END; $$;
      CREATE TRIGGER fail_assignee_write BEFORE INSERT ON app_project_task_assignees
        FOR EACH ROW EXECUTE FUNCTION fail_assignee_write();
    `);
    await assert.rejects(save(id, { case_code: "should-rollback" }, [2]), /Simulated/);
    assert.deepEqual(await assignees(id), [1, 2]);
    assert.equal((await db.query("SELECT case_code FROM app_project_tasks WHERE id=$1", [id])).rows[0].case_code, "MULTI");
    await db.exec("DROP TRIGGER fail_assignee_write ON app_project_task_assignees;");

    // Any assignee, including the second person, is protected by a user foreign key.
    await assert.rejects(db.exec("DELETE FROM app_users WHERE id=2"), /foreign key constraint/);
    await save(id, {}, [2]);
    await db.exec(migration);
    assert.deepEqual(await assignees(id), [2]);
    await save(id, { project_id: 2 }, [1]);
    assert.deepEqual(await assignees(id), [1]);
    await save(id, {}, []);
    assert.deepEqual(await assignees(id), []);
    assert.equal((await db.query("SELECT assignee_id FROM app_project_tasks WHERE id=$1", [id])).rows[0].assignee_id, null);
    await save(id, {}, [1]);
    await db.query("DELETE FROM app_project_tasks WHERE id=$1", [id]);
    assert.deepEqual(await assignees(id), []);

    for (const role of ["anon", "authenticated"]) {
      const result = await db.query("SELECT has_function_privilege($1, 'save_project_task(bigint,jsonb,integer[])', 'EXECUTE') AS allowed", [role]);
      assert.equal(result.rows[0].allowed, false);
    }
  } finally {
    await db.close();
  }
});
