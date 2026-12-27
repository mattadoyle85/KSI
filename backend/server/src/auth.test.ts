// Admin access guards, run through the real admin router. The database and
// Firebase calls are replaced below, so nothing here reaches a live service.
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import type { AuthUser } from "./auth.js";

const FOUNDER = "founder@example.test";

// env.ts fails fast without these. The key is a throwaway made for this run.
Object.assign(process.env, {
  DATABASE_URL: "postgres://test@localhost:1/test",
  STRIPE_SECRET_KEY: "sk_test_unused",
  STRIPE_WEBHOOK_SECRET: "whsec_unused",
  FIREBASE_PROJECT_ID: "test",
  FIREBASE_CLIENT_EMAIL: "test@example.test",
  FIREBASE_PRIVATE_KEY: generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  }).privateKey,
  ADMIN_EMAILS: FOUNDER,
});

type Token = {
  uid: string;
  email: string;
  email_verified?: boolean;
  firebase?: { sign_in_second_factor?: string };
};

let server: Server;
let base: string;
let founderStatus: typeof import("./auth.js").founderStatus;
let token: Token;
let row: AuthUser | null; // the caller's row in `users`
let passwordsSet: string[];
let loginsCreated: string[];
let env: typeof import("./env.js").env;
let target: { uid: string; role: AuthUser["role"] } | null; // the login being acted on
let resetCalls: string[]; // Firebase calls made by a second-step reset, in order
let emails: { To: string; TextBody: string }[];
let emailFails: boolean;
let revokeFails: boolean;

function userRow(role: AuthUser["role"], email: string): AuthUser {
  return { id: "1", firebase_uid: "u1", handle: "h", name: "N", email, role, status: "active", verified: false };
}

async function fakeQuery(text: string, params: unknown[] = []) {
  const found = () => ({ rowCount: row ? 1 : 0, rows: row ? [row] : [] });
  if (/select 1 from users where firebase_uid = \$1 and role in/.test(text)) {
    const hit = target?.uid === params[0] && ["admin", "moderator"].includes(target!.role);
    return { rowCount: hit ? 1 : 0, rows: [] };
  }
  if (/from users where firebase_uid/.test(text)) return found();
  if (/update users set role = 'admin'/.test(text)) {
    row = { ...row!, role: "admin" };
    return found();
  }
  if (/insert into users/.test(text)) {
    const [, , , email, role, verified] = params as [string, string, string, string, AuthUser["role"], boolean];
    row = { ...userRow(role, email), verified };
    return found();
  }
  if (/from users u order by/.test(text)) return { rowCount: 0, rows: [] }; // GET /admin/users
  throw new Error(`unexpected query: ${text}`);
}

before(async () => {
  const { pool } = await import("./db.js");
  const { adminAuth } = await import("./firebase.js");
  const auth = await import("./auth.js");
  const { adminRouter } = await import("./routes/admin.js");
  const { errorHandler } = await import("./http.js");
  founderStatus = auth.founderStatus;
  ({ env } = await import("./env.js"));
  Object.assign(env.email, { postmarkServerToken: "unused", from: "ksi@example.test" });
  // Postmark is answered here; the only real requests go to the local server.
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith("http://127.0.0.1:")) return realFetch(url, init);
    if (String(url) !== "https://api.postmarkapp.com/email") throw new Error(`unexpected request: ${url}`);
    if (emailFails) return new Response("down", { status: 500 });
    emails.push(JSON.parse(String(init?.body)));
    return Response.json({ MessageID: "m1" });
  };

  Object.assign(pool, { query: fakeQuery });
  Object.assign(adminAuth, {
    verifyIdToken: async () => token,
    getUserByEmail: async () => {
      if (!target) throw Object.assign(new Error("no user"), { code: "auth/user-not-found" });
      return { uid: target.uid };
    },
    updateUser: async (uid: string, change: { password?: string }) => {
      if (change.password) passwordsSet.push(uid);
      else resetCalls.push(`update ${uid} ${JSON.stringify(change)}`);
    },
    revokeRefreshTokens: async (uid: string) => {
      if (revokeFails) throw new Error("revoke failed");
      resetCalls.push(`revoke ${uid}`);
    },
    createUser: async ({ email }: { email: string }) => {
      loginsCreated.push(email);
      return { uid: "new" };
    },
  });

  const app = express();
  app.use(express.json());
  app.use(adminRouter);
  // Stands in for routes that check req.user.role inline (posts.ts, connect.ts).
  app.get("/whoami", auth.requireAuth, (req, res) => res.json({ role: req.user!.role }));
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => server.close());

beforeEach(() => {
  row = null;
  passwordsSet = [];
  loginsCreated = [];
  target = { uid: "target", role: "user" };
  resetCalls = [];
  emails = [];
  emailFails = false;
  revokeFails = false;
  env.adminSecondStepRequired = false;
});

async function call(method: "GET" | "POST", path: string, body = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { authorization: "Bearer t", "content-type": "application/json" },
    body: method === "POST" ? JSON.stringify({ email: FOUNDER, password: "long-enough", name: "N", ...body }) : undefined,
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}
const listUsers = () => call("GET", "/admin/users");
const setPassword = () => call("POST", "/admin/set-password");
const roleSeen = async () => (await call("GET", "/whoami")).body.role;

test("founderStatus needs a listed and verified email", () => {
  assert.equal(founderStatus("Founder@Example.test", true, [FOUNDER]), "verified");
  assert.equal(founderStatus(FOUNDER, false, [FOUNDER]), "unverified");
  assert.equal(founderStatus("other@example.test", true, [FOUNDER]), "none");
  assert.equal(founderStatus(undefined, true, [FOUNDER]), "none");
});

test("verified founder is promoted on first sign-in", async () => {
  token = { uid: "u1", email: FOUNDER, email_verified: true };
  assert.equal((await listUsers()).status, 200);
  assert.equal(row?.role, "admin");
  assert.equal(row?.verified, true);
});

test("verified founder with an ordinary row is promoted", async () => {
  token = { uid: "u1", email: FOUNDER, email_verified: true };
  row = userRow("user", FOUNDER);
  assert.equal((await setPassword()).status, 200);
  assert.equal(row?.role, "admin");
  assert.deepEqual(passwordsSet, ["target"]);
});

for (const email_verified of [false, undefined]) {
  test(`unverified founder is not promoted (email_verified: ${email_verified})`, async () => {
    token = { uid: "u1", email: FOUNDER, email_verified };
    const first = await listUsers(); // inserts the row
    assert.equal(first.status, 403);
    assert.equal(first.body.code, "email_unverified");
    assert.equal(row?.role, "user");
    assert.equal(row?.verified, false);
    assert.equal((await listUsers()).status, 403); // now an existing row
    assert.equal(row?.role, "user");
  });
}

for (const role of ["admin", "moderator"] as const) {
  test(`unverified founder with an existing ${role} row has no power`, async () => {
    token = { uid: "u1", email: FOUNDER, email_verified: false };
    row = userRow(role, FOUNDER);
    for (const res of [await listUsers(), await setPassword()]) {
      assert.equal(res.status, 403);
      assert.equal(res.body.code, "email_unverified");
    }
    assert.deepEqual(passwordsSet, []);
    assert.equal(await roleSeen(), "user");
    assert.equal(row?.role, role); // the database row is left alone
  });
}

test("moderator can't set passwords but keeps other admin routes", async () => {
  token = { uid: "u1", email: "mod@example.test", email_verified: true };
  row = userRow("moderator", token.email);
  assert.equal((await setPassword()).status, 403);
  assert.deepEqual(passwordsSet, []);
  assert.equal((await listUsers()).status, 200);
  assert.equal(await roleSeen(), "moderator");
});

test("moderator can create ordinary logins but not a founder's", async () => {
  token = { uid: "u1", email: "mod@example.test", email_verified: true };
  row = userRow("moderator", token.email);
  assert.equal((await call("POST", "/admin/users")).status, 403);
  assert.equal((await call("POST", "/admin/users", { email: FOUNDER.toUpperCase() })).status, 403);
  assert.deepEqual(loginsCreated, []);
  assert.equal((await call("POST", "/admin/users", { email: "new@example.test" })).status, 201);
  assert.deepEqual(loginsCreated, ["new@example.test"]);
});

test("ordinary user is refused", async () => {
  token = { uid: "u1", email: "user@example.test", email_verified: true };
  row = userRow("user", token.email);
  assert.equal((await listUsers()).status, 403);
  assert.equal((await setPassword()).status, 403);
  assert.deepEqual(passwordsSet, []);
});

test("non-founder admin is unaffected, verified or not", async () => {
  for (const email_verified of [true, false]) {
    token = { uid: "u1", email: "admin@example.test", email_verified };
    row = userRow("admin", token.email);
    assert.equal((await listUsers()).status, 200);
    assert.equal((await setPassword()).status, 200);
    assert.equal(await roleSeen(), "admin");
  }
  assert.equal(passwordsSet.length, 2);
});

// Two-step sign-in. "totp" stands in for whatever Firebase really sends.
const factor = { sign_in_second_factor: "totp" };
const secondStep = () => call("GET", "/admin/second-step");
const reset = (email = "lost@example.test") => call("POST", "/admin/second-step/reset", { email });
const signInFounder = (firebase?: Token["firebase"]) => {
  token = { uid: "u1", email: FOUNDER, email_verified: true, firebase };
  row = userRow("admin", FOUNDER);
};

for (const role of ["admin", "moderator"] as const) {
  test(`setting off: ${role} without a second factor keeps access`, async () => {
    token = { uid: "u1", email: "a@example.test", email_verified: true };
    row = userRow(role, token.email);
    assert.equal((await listUsers()).status, 200);
    assert.equal(await roleSeen(), role);
  });

  test(`setting on: ${role} without a second factor is held back`, async () => {
    env.adminSecondStepRequired = true;
    for (const firebase of [undefined, {}, { sign_in_second_factor: "" }]) {
      token = { uid: "u1", email: "a@example.test", email_verified: true, firebase };
      row = userRow(role, token.email);
      const res = await listUsers();
      assert.equal(res.status, 403);
      assert.equal(res.body.code, "second_factor_required");
      assert.equal(await roleSeen(), "user"); // still signed in, as an ordinary user
      assert.equal(row.role, role); // the database row is left alone
    }
  });

  test(`setting on: ${role} with a second factor keeps access`, async () => {
    env.adminSecondStepRequired = true;
    token = { uid: "u1", email: "a@example.test", email_verified: true, firebase: factor };
    row = userRow(role, token.email);
    assert.equal((await listUsers()).status, 200);
    assert.equal(await roleSeen(), role);
  });
}

test("setting on: verified founder is still promoted, but held back without a second factor", async () => {
  env.adminSecondStepRequired = true;
  token = { uid: "u1", email: FOUNDER, email_verified: true };
  assert.equal((await listUsers()).body.code, "second_factor_required");
  assert.equal(row?.role, "admin");
});

test("setting on: an unverified email is reported first", async () => {
  env.adminSecondStepRequired = true;
  token = { uid: "u1", email: FOUNDER, email_verified: false };
  row = userRow("admin", FOUNDER);
  assert.equal((await listUsers()).body.code, "email_unverified");
  assert.equal((await secondStep()).body.code, "email_unverified");
});

test("setting on: ordinary users are unaffected", async () => {
  env.adminSecondStepRequired = true;
  for (const role of ["user", "charity_admin"] as const) {
    token = { uid: "u1", email: "user@example.test", email_verified: true };
    row = userRow(role, token.email);
    const me = await call("GET", "/whoami");
    assert.equal(me.status, 200);
    assert.equal(me.body.role, role);
    const res = await listUsers();
    assert.equal(res.status, 403);
    assert.equal(res.body.code, undefined);
  }
});

test("second-step status: who sees what", async () => {
  signInFounder();
  assert.deepEqual((await secondStep()).body, { required: false, active: false, canReset: false });
  env.adminSecondStepRequired = true;
  assert.deepEqual((await secondStep()).body, { required: true, active: false, canReset: false });
  signInFounder(factor);
  assert.deepEqual((await secondStep()).body, { required: true, active: true, canReset: true });

  for (const role of ["admin", "moderator"] as const) {
    token = { uid: "u1", email: "a@example.test", email_verified: true };
    row = userRow(role, token.email);
    const res = await secondStep(); // held back everywhere else
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { required: true, active: false, canReset: false });
    token.firebase = factor;
    assert.deepEqual((await secondStep()).body, { required: true, active: true, canReset: false });
  }
});

test("second-step status: refused to ordinary users and unverified founders", async () => {
  for (const required of [false, true]) {
    env.adminSecondStepRequired = required;
    token = { uid: "u1", email: "user@example.test", email_verified: true, firebase: factor };
    row = userRow("user", token.email);
    assert.equal((await secondStep()).status, 403);
    token = { uid: "u1", email: FOUNDER, email_verified: false, firebase: factor };
    row = userRow("admin", FOUNDER);
    const res = await secondStep();
    assert.equal(res.status, 403);
    assert.equal(res.body.code, "email_unverified");
  }
});

test("reset: founder with a second factor clears an admin's or moderator's", async () => {
  signInFounder(factor);
  for (const required of [false, true]) {
    for (const role of ["admin", "moderator"] as const) {
      env.adminSecondStepRequired = required;
      target = { uid: "target", role };
      resetCalls = [];
      emails = [];
      const res = await reset(" Lost@Example.test ");
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { ok: true, email: "lost@example.test" });
      assert.deepEqual(resetCalls, [
        'update target {"multiFactor":{"enrolledFactors":null}}',
        "revoke target",
      ]);
      assert.equal(emails.length, 1);
      assert.equal(emails[0]!.To, "lost@example.test");
      assert.ok(emails[0]!.TextBody.includes(FOUNDER)); // says who did it
    }
  }
});

test("reset: another founder's address works even with an ordinary row", async () => {
  signInFounder(factor);
  env.adminEmails.push("second@example.test");
  try {
    assert.equal((await reset("second@example.test")).status, 200);
    assert.equal(resetCalls.length, 2);
  } finally {
    env.adminEmails.pop();
  }
});

test("reset: writes who and whom to the server log", async (t) => {
  signInFounder(factor);
  target = { uid: "target", role: "admin" };
  const log = t.mock.method(console, "log", () => {});
  await reset();
  const line = log.mock.calls.map((c) => String(c.arguments[0])).find((l) => l.startsWith("[audit]"));
  assert.ok(line?.includes(FOUNDER) && line.includes("lost@example.test"), line);
});

test("reset: every refusal leaves the target alone", async () => {
  target = { uid: "target", role: "admin" };
  const refused = async (status: number, code?: string, email?: string) => {
    const res = await reset(email);
    assert.equal(res.status, status);
    assert.equal(res.body.code, code);
    return res.body.error;
  };

  signInFounder(); // founder without a second factor, setting off then on
  await refused(403, "second_factor_required");
  env.adminSecondStepRequired = true;
  await refused(403, "second_factor_required");
  env.adminSecondStepRequired = false;

  token = { uid: "u1", email: FOUNDER, email_verified: false, firebase: factor };
  await refused(403, "email_unverified");

  for (const role of ["admin", "moderator", "user"] as const) {
    token = { uid: "u1", email: "a@example.test", email_verified: true, firebase: factor };
    row = userRow(role, token.email);
    await refused(403);
  }

  signInFounder(factor);
  await refused(400, undefined, "not-an-email");
  target = { uid: "u1", role: "admin" };
  await refused(400, undefined, FOUNDER); // themselves
  target = { uid: "target", role: "user" };
  const notAdmin = await refused(404);
  target = null;
  assert.equal(await refused(404), notAdmin); // doesn't reveal whether a login exists

  assert.deepEqual(resetCalls, []);
  assert.deepEqual(emails, []);
});

test("reset: a failed email doesn't fail the reset", async () => {
  signInFounder(factor);
  target = { uid: "target", role: "admin" };
  emailFails = true;
  assert.equal((await reset()).status, 200);
  assert.equal(resetCalls.length, 2);
});

test("reset: if signing them out fails it says so, and can be repeated", async () => {
  signInFounder(factor);
  target = { uid: "target", role: "admin" };
  revokeFails = true;
  assert.equal((await reset()).status, 500);
  revokeFails = false;
  assert.equal((await reset()).status, 200);
});
