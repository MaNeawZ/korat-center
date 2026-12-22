import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test, before, after, beforeEach } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import * as jose from "jose";
import { compare } from "bcryptjs";
import nodemailer from "nodemailer";
import { PGlite } from "@electric-sql/pglite";

const require = createRequire(import.meta.url);
const db = new PGlite();
const callbacks = [];
const messages = [];
const transportOptions = [];
let smtpFails = false;
let sessionCookie;
const envKeys = ["AUTH_SECRET", "APP_URL", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"];
const previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));

function loadTS(path, mocks = {}) {
  const source = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  } });
  const loadedModule = { exports: {} };
  vm.runInNewContext(compiled.outputText, {
    module: loadedModule, exports: loadedModule.exports, Buffer, URL, process, TextEncoder,
    console: { error() {} },
    require: (name) => name === "server-only" ? {} : (mocks[name] ?? require(name)),
  });
  return loadedModule.exports;
}

const helpers = loadTS("src/lib/password-reset.ts");
const { createResetToken, hashResetValue, resetEmailSchema, resetPasswordSchema, resetLink } = helpers;
const emailModule = loadTS("src/lib/reset-email.ts", {
  nodemailer: {
    createTransport(options) {
      transportOptions.push(options);
      return { async sendMail(mail) {
        if (smtpFails) throw new Error("Simulated SMTP failure");
        // Exercise Nodemailer's message composition without external delivery.
        const result = await nodemailer.createTransport({ jsonTransport: true }).sendMail(mail);
        messages.push(JSON.parse(result.message));
        return { ...result, accepted: [mail.to] };
      } };
    },
  },
});
const auth = loadTS("src/lib/auth.ts", {
  react: { cache: (fn) => fn },
  jose,
  "next/headers": { cookies: async () => ({
    get: () => sessionCookie ? { value: sessionCookie } : undefined,
    set: (_name, value) => { sessionCookie = value; },
    delete: () => { sessionCookie = undefined; },
  }) },
  "next/navigation": { redirect: (path) => { throw new Error(`REDIRECT:${path}`); } },
  "@/lib/users": { getSessionUser: async (id) => (await db.query("SELECT * FROM public.app_users WHERE id=$1", [id])).rows[0] ?? null },
});
const rpc = async (name, params) => {
  const queries = {
    request_password_reset: ["SELECT public.request_password_reset($1,$2,$3) AS result", [params.p_email, params.p_email_hash, params.p_token_hash]],
    is_password_reset_valid: ["SELECT public.is_password_reset_valid($1) AS result", [params.p_token_hash]],
    consume_password_reset: ["SELECT public.consume_password_reset($1,$2) AS result", [params.p_token_hash, params.p_password_hash]],
  };
  const [sql, values] = queries[name];
  return { data: (await db.query(sql, values)).rows[0].result, error: null };
};
const actions = loadTS("src/app/password-reset-actions.ts", {
  "@/lib/password-reset": helpers,
  "@/lib/reset-email": emailModule,
  "@/lib/auth": auth,
  "next/server": { after: (fn) => callbacks.push(fn) },
  "next/navigation": { redirect: (path) => { throw new Error(`REDIRECT:${path}`); } },
  "@/lib/supabase": { getSupabaseAdmin: () => ({
    rpc,
    from: () => ({ delete: () => ({ eq: async (_column, tokenHash) => {
      await db.query("DELETE FROM public.app_password_reset_tokens WHERE token_hash=$1", [tokenHash]);
      return { error: null };
    } }) }),
  }) },
});
const migration = readFileSync(new URL("../supabase/migrations/020_nodemailer_password_reset.sql", import.meta.url), "utf8");
before(async () => {
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
  await db.exec(readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
  await db.exec(migration);
  await db.exec(migration);
});
after(async () => {
  await db.close();
  for (const key of envKeys) {
    if (previousEnv[key] === undefined) delete process.env[key];
    else process.env[key] = previousEnv[key];
  }
});
beforeEach(async () => {
  callbacks.length = messages.length = transportOptions.length = 0;
  smtpFails = false;
  sessionCookie = undefined;
  Object.assign(process.env, {
    AUTH_SECRET: "test-secret-with-at-least-thirty-two-characters",
    APP_URL: "https://team.example.com", SMTP_HOST: "smtp.gmail.com", SMTP_PORT: "465",
    SMTP_USER: "sender@example.com", SMTP_PASS: "test-app-password", SMTP_FROM: "",
  });
  await db.exec("TRUNCATE public.app_password_reset_tokens, public.app_password_reset_requests, public.app_users RESTART IDENTITY CASCADE;");
  await db.query("INSERT INTO public.app_users(id,name,username,email,password_hash,updated_at) VALUES (2,'Test','test','User@example.com','old-password-hash',now())");
});

const form = (values) => { const data = new FormData(); for (const [key, value] of Object.entries(values)) data.set(key, value); return data; };
async function issue(email = "user@example.com", token = "a".repeat(64)) {
  return (await rpc("request_password_reset", { p_email: email, p_email_hash: hashResetValue(email.toLowerCase()), p_token_hash: token })).data;
}
async function valid(token = "a".repeat(64)) {
  return (await rpc("is_password_reset_valid", { p_token_hash: token })).data;
}
async function consume(token = "a".repeat(64), password = "new-password-hash") {
  return (await rpc("consume_password_reset", { p_token_hash: token, p_password_hash: password })).data;
}

test("random tokens, normalized emails, and Unicode bcrypt byte limits", () => {
  const a = createResetToken(), b = createResetToken();
  assert.match(a.token, /^[a-f0-9]{64}$/);
  assert.notEqual(a.token, b.token);
  assert.notEqual(a.token, a.tokenHash);
  assert.equal(a.tokenHash, hashResetValue(a.token));
  assert.equal(resetEmailSchema.parse(" User@Example.com "), "user@example.com");
  const parse = (password, confirmPassword = password) => resetPasswordSchema.safeParse({ token: a.token, password, confirmPassword }).success;
  assert.equal(parse("1234567"), false);
  assert.equal(parse("12345678", "87654321"), false);
  assert.equal(parse("a".repeat(72)), true);
  assert.equal(parse("a".repeat(73)), false);
  assert.equal(parse("ก".repeat(24)), true);
  assert.equal(parse("ก".repeat(25)), false);
});

test("reset URL is constrained to configured HTTPS origin or localhost", () => {
  process.env.APP_URL = "https://example.com/ignored";
  assert.equal(resetLink("abc"), "https://example.com/reset-password?token=abc");
  process.env.APP_URL = "http://example.com";
  assert.throws(() => resetLink("abc"));
  process.env.APP_URL = "http://localhost:3000";
  assert.equal(resetLink("abc"), "http://localhost:3000/reset-password?token=abc");
});

test("full flow composes mail, hashes password, consumes token and revokes old session", async () => {
  const user = (await db.query("SELECT * FROM public.app_users WHERE id=2")).rows[0];
  await auth.createSession(user);
  const oldCookie = sessionCookie;
  assert.equal((await auth.getSession()).id, 2);
  const response = await actions.requestPasswordReset({}, form({ email: "user@example.com" }));
  assert.ok(response.success);
  assert.equal(messages.length, 0); // SMTP runs after the response.
  await callbacks[0]();
  assert.equal(messages.length, 1);
  assert.equal(messages[0].to[0].address, "User@example.com");
  const link = messages[0].text.match(/https:\/\/team\.example\.com\/reset-password\?token=[a-f0-9]+/)[0];
  const token = new URL(link).searchParams.get("token");
  assert.equal(await valid(hashResetValue(token)), true);
  await assert.rejects(actions.resetPassword({}, form({ token, password: "new-password-123", confirmPassword: "new-password-123" })), /REDIRECT:\/\?success=/);
  assert.equal(await valid(hashResetValue(token)), false);
  const updated = (await db.query("SELECT * FROM public.app_users WHERE id=2")).rows[0];
  assert.equal(await compare("new-password-123", updated.password_hash), true);
  assert.equal(updated.session_version, 1);
  assert.equal(sessionCookie, undefined);
  sessionCookie = oldCookie;
  assert.equal(await auth.getSession(), null);
  await auth.createSession(updated);
  assert.equal((await auth.getSession()).id, 2);
});

test("Gmail uses TLS and port 587 requires STARTTLS", async () => {
  await emailModule.sendResetEmail("user@example.com", "https://example.com/reset-password?token=abc");
  assert.equal(transportOptions[0].host, "smtp.gmail.com");
  assert.equal(transportOptions[0].secure, true);
  assert.equal(transportOptions[0].auth.user, "sender@example.com");
  process.env.SMTP_PORT = "587";
  await emailModule.sendResetEmail("user@example.com", "https://example.com/reset-password?token=abc");
  assert.equal(transportOptions[1].secure, false);
  assert.equal(transportOptions[1].requireTLS, true);
});

test("unknown email has the same response and sends no email", async () => {
  const unknown = await actions.requestPasswordReset({}, form({ email: "unknown@example.com" }));
  assert.equal(callbacks.length, 0);
  const known = await actions.requestPasswordReset({}, form({ email: "user@example.com" }));
  assert.equal(unknown.success, known.success);
  assert.equal(callbacks.length, 1);
});

test("missing SMTP configuration creates no token", async () => {
  process.env.SMTP_PASS = "";
  const response = await actions.requestPasswordReset({}, form({ email: "user@example.com" }));
  assert.ok(response.error);
  assert.equal(callbacks.length, 0);
  assert.equal((await db.query("SELECT * FROM public.app_password_reset_tokens")).rows.length, 0);
});

test("SMTP failure invalidates the pending token", async () => {
  smtpFails = true;
  const response = await actions.requestPasswordReset({}, form({ email: "user@example.com" }));
  assert.ok(response.success);
  await callbacks[0]();
  assert.equal((await db.query("SELECT * FROM public.app_password_reset_tokens")).rows.length, 0);
});

test("token lifetime is 30 minutes and duplicate requests are throttled", async () => {
  assert.equal(await issue(), "User@example.com");
  assert.equal(await issue(), null);
  const ttl = Number((await db.query("SELECT extract(epoch FROM (expires_at-now())) AS ttl FROM public.app_password_reset_tokens")).rows[0].ttl);
  assert.ok(ttl > 1790 && ttl <= 1800);
});

test("ambiguous mixed-case addresses do not select another account", async () => {
  await db.query("INSERT INTO public.app_users(id,name,username,email,password_hash,updated_at) VALUES (3,'Other','other','user@example.com','other-hash',now())");
  assert.equal(await issue(), null);
});

test("viewing a link does not consume it and two submissions can only consume once", async () => {
  await issue();
  assert.equal(await valid(), true);
  assert.equal(await valid(), true);
  const results = await Promise.all([consume(undefined, "first"), consume(undefined, "second")]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(await consume(), false);
});

test("expired and forged links cannot pass validation or change a password", async () => {
  await issue();
  assert.equal(await valid("b".repeat(64)), false);
  assert.equal(await consume("b".repeat(64)), false);
  await db.exec("UPDATE public.app_password_reset_tokens SET expires_at=now()-interval '1 second'");
  assert.equal(await valid(), false);
  assert.equal(await consume(), false);
});

test("new request replaces the old link after cooldown", async () => {
  await issue();
  await db.exec("UPDATE public.app_password_reset_requests SET requested_at=now()-interval '6 minutes'");
  assert.equal(await issue("user@example.com", "b".repeat(64)), "User@example.com");
  assert.equal(await consume(), false);
  assert.equal(await consume("b".repeat(64)), true);
});

test("email or password changes invalidate old links", async () => {
  await issue();
  await db.exec("UPDATE public.app_users SET email='new@example.com' WHERE id=2");
  assert.equal(await valid(), false);
  assert.equal(await consume(), false);
  await db.exec("UPDATE public.app_users SET email='User@example.com', password_hash='changed' WHERE id=2");
  assert.equal(await valid(), false);
  assert.equal(await consume(), false);
});

test("database failure rolls back password change and token consumption together", async () => {
  await issue();
  await assert.rejects(() => consume(undefined, "x".repeat(256)));
  assert.equal(await valid(), true);
  assert.equal(await consume(), true);
});

test("anon and authenticated roles cannot call reset RPCs or read tokens", async () => {
  for (const role of ["anon", "authenticated"]) {
    const { rows } = await db.query("SELECT has_function_privilege($1,'public.consume_password_reset(text,text)','EXECUTE') AS consume, has_function_privilege($1,'public.request_password_reset(text,text,text)','EXECUTE') AS request, has_function_privilege($1,'public.is_password_reset_valid(text)','EXECUTE') AS validate, has_table_privilege($1,'public.app_password_reset_tokens','SELECT') AS read", [role]);
    assert.deepEqual(rows[0], { consume: false, request: false, validate: false, read: false });
  }
});
