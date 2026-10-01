import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
function load(path, mocks = {}, globals = {}) {
  const source = readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } });
  const loadedModule = { exports: {} };
  vm.runInNewContext(compiled.outputText, {
    module: loadedModule, exports: loadedModule.exports, URL, FormData, ...globals,
    require: (name) => name === "server-only" ? {} : (mocks[name] ?? require(name)),
  });
  return loadedModule.exports;
}

test("edit form restores all checked assignees using repeated form fields", () => {
  const { ProjectTaskForm } = load("app/project-task-form.tsx", {
    "@/app/project-task-file-picker": { ProjectTaskFilePicker: () => null },
  });
  const markup = renderToStaticMarkup(React.createElement(ProjectTaskForm, {
    projects: [{ id: 1, name: "Project", members: [{ id: 1, name: "One" }, { id: 2, name: "Two" }, { id: 3, name: "Three" }] }],
    action: async () => {},
    initial: { projectId: 1, assigneeIds: [1, 2], workType: "defect", priority: "medium", status: "todo" },
  }));
  const inputs = markup.match(/<input[^>]+name="assignee_ids"[^>]*>/g);
  assert.equal(inputs.length, 3);
  assert.match(inputs[0], /checked=""/);
  assert.match(inputs[1], /checked=""/);
  assert.doesNotMatch(inputs[2], /checked=""/);
  assert.match(markup, /เลือกแล้ว 2 คน/);
});

test("table displays every assignee and lets the second assignee edit", () => {
  const { ProjectTaskDataTable } = load("app/project-task-data-table.tsx", {
    "@/app/project-task-actions": { deleteProjectTask: async () => {} },
    "@/app/project-task-delete-button": { ProjectTaskDeleteButton: () => null },
    "@/app/project-task-modal": { ProjectTaskModal: () => null },
  });
  const task = {
    id: 5, case_code: "CASE", work_type: "defect", priority: "medium", status: "todo", images_b64: [],
    assignees: [{ user_id: 1, app_users: { name: "One" } }, { user_id: 2, app_users: { name: "Two" } }],
  };
  const render = (id, status = "todo", canEditAll = false) => renderToStaticMarkup(React.createElement(ProjectTaskDataTable, { tasks: [{ ...task, status }], projects: [], currentUserId: id, canEditAll }));
  assert.match(render(2), /One, Two/);
  assert.match(render(2), /aria-label="แก้ไขเคส CASE" aria-haspopup="dialog"/);
  assert.match(render(2), /aria-label="ปิดเคส CASE" aria-haspopup="dialog"/);
  assert.doesNotMatch(render(3), /aria-label="(?:แก้ไข|ปิด)เคส CASE"/);
  assert.doesNotMatch(render(2, "done"), /aria-label="ปิดเคส CASE"/);
  assert.match(render(3, "todo", true), /aria-label="ปิดเคส CASE"/);
});

test("Discord includes all names, deduplicates valid mentions and handles no assignees", async () => {
  const messages = [];
  const { sendProjectTaskToDiscord } = load("lib/discord.ts", {}, {
    process: { env: { DISCORD_WEBHOOK_SOCIAL: "https://discord.com/api/webhooks/test/test" } },
    fetch: async (_url, options) => {
      messages.push(JSON.parse(options.body instanceof FormData ? options.body.get("payload_json") : options.body));
      return { ok: true, json: async () => ({ id: "3", channel_id: "2", guild_id: "1" }) };
    },
  });
  const payload = { projectName: "Social", caseCode: "CASE", workType: "defect", priority: "medium", status: "todo", note: "", startDate: "", dueDate: "", submittedBy: "Tester", files: [] };
  await sendProjectTaskToDiscord({ ...payload, assignees: [
    { name: "One", discordUserId: "12345678901234567" },
    { name: "Two", discordUserId: "22345678901234567" },
    { name: "Same ID", discordUserId: "12345678901234567" },
    { name: "No Discord", discordUserId: "@everyone" },
  ] });
  assert.deepEqual(messages[0].allowed_mentions, { parse: [], users: ["12345678901234567", "22345678901234567"] });
  assert.match(messages[0].embeds[0].fields[0].value, /One[\s\S]*Two[\s\S]*No Discord/);
  await sendProjectTaskToDiscord({ ...payload, assignees: [] });
  assert.equal(messages[1].embeds[0].fields[0].value, "รอผู้รับผิดชอบ");
  assert.deepEqual(messages[1].allowed_mentions.users, []);

  messages.length = 0;
  await sendProjectTaskToDiscord({ ...payload, assignees: Array.from({ length: 120 }, (_, i) => ({ name: `Member ${i}`, discordUserId: String(10000000000000000n + BigInt(i)) })) });
  assert.equal(messages.length, 3);
  assert.equal(new Set(messages.flatMap((message) => message.allowed_mentions.users)).size, 120);
  for (const message of messages) assert.ok(message.content.length <= 2000);
});
