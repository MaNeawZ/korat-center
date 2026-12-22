import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";

function fixture() {
  const requests = [];
  const db = createClient("https://test.supabase.co", "test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url) => {
      requests.push(new URL(url).searchParams);
      return Response.json([], { headers: { "content-range": "*/42" } });
    } },
  });
  function load(name) {
    const source = readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
    const compiled = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const exports = {};
    vm.runInNewContext(compiled.outputText, {
      exports,
      require(id) {
        if (id === "server-only") return {};
        if (id === "@/lib/access") return load("access");
        if (id === "@/lib/supabase") return { getSupabaseAdmin: () => db };
        throw new Error(id);
      },
    });
    return exports;
  }
  return { requests, load };
}

test("session checks skip profile pictures and still read the session version", async () => {
  const { requests, load } = fixture();
  await load("users").getSessionUser(7);
  assert.equal(requests[0].get("id"), "eq.7");
  assert.match(requests[0].get("select"), /session_version/);
  assert.doesNotMatch(requests[0].get("select"), /image_b64|\*/);
});

test("project visibility uses one request and filters a separate membership join", async () => {
  const { requests, load } = fixture();
  const { getVisibleProjects } = load("work");
  const member = { id: 7, role: "normal", username: "member" };
  await getVisibleProjects(member);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].get("access.user_id"), "eq.7");
  assert.match(requests[0].get("select"), /access:app_project_members!inner\(\)/);
  assert.match(requests[0].get("select"), /app_project_members\(user_id,app_users\(name\)\)/);
  await getVisibleProjects({ ...member, role: "admin" });
  assert.equal(requests[1].has("access.user_id"), false);
  assert.doesNotMatch(requests[1].get("select"), /!inner/);
});

test("pagination keeps private logs and own-profile lists scoped to the current account", async () => {
  const { requests, load } = fixture();
  const { pageRange } = load("page-range");
  for (const value of ["0", "-1", "2.5", "bad", "1e40", undefined]) {
    assert.equal(pageRange(value, 20).page, 1);
  }
  const { from, to } = pageRange("2", 20);
  const result = await load("work").getMyLogs(7, from, to);
  assert.equal(result.count, 42);
  assert.equal(requests[0].get("user_id"), "eq.7");
  assert.equal(requests[0].get("visibility"), "eq.private");
  assert.equal(requests[0].get("offset"), "20");
  assert.equal(requests[0].get("limit"), "20");
  assert.equal(requests[0].get("order"), "work_date.desc,id.desc");
  await load("users").getUserPage(0, 11, 7);
  assert.equal(requests[1].get("id"), "eq.7");
  assert.equal(requests[1].get("limit"), "12");
});
