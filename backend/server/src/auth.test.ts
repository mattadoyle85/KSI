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

type Token = { uid: string; email: string; email_verified?: boolean };

let server: Server;
let base: string;
let founderStatus: typeof import("./auth.js").founderStatus;
let token: Token;
let row: AuthUser | null; // the caller's row in `users`
let target: AuthUser | null; // the row a status change is aimed at
let login: Record<string, unknown>; // the Firebase login set-password is aimed at
let passwordsSet: string[];
let loginsCreated: string[];
let loginCreatedVerified: boolean | undefined;
let firebaseCalls: unknown[][];

function userRow(role: AuthUser["role"], email: string): AuthUser {
  return { id: "1", firebase_uid: "u1", handle: "h", name: "N", email, role, status: "active", verified: false };
}

async function fakeQuery(text: string, params: unknown[] = []) {
  const found = () => ({ rowCount: row ? 1 : 0, rows: row ? [row] : [] });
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
  if (/update users set status/.test(text)) {
    // Mirrors the where clause; the SQL itself needs a real Postgres to run.
    assert.match(text, /role <> 'admin'\s+and \(\$3::boolean or lower\(coalesce\(email, ''\)\) <> all\(\$4::text\[\]\)\)/);
    const [status, , fullAdmin, adminEmails] = params as [AuthUser["status"], string, boolean, string[]];
    const ok = target && (status !== "suspended" ||
      (target.role !== "admin" && (fullAdmin || !adminEmails.includes(target.email!.toLowerCase()))));
    if (!ok) return { rowCount: 0, rows: [] };
    target = { ...target!, status };
    return { rowCount: 1, rows: [target] };
  }
  if (/select role from users where id/.test(text)) return { rowCount: target ? 1 : 0, rows: target ? [target] : [] };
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

  Object.assign(pool, { query: fakeQuery });
  Object.assign(adminAuth, {
    verifyIdToken: async () => token,
    getUserByEmail: async () => login,
    updateUser: async (uid: string, props: Record<string, unknown>) => {
      firebaseCalls.push(["update", props]);
      if (props.password) passwordsSet.push(uid);
    },
    revokeRefreshTokens: async () => void firebaseCalls.push(["revoke"]),
    createUser: async ({ email, emailVerified }: { email: string; emailVerified: boolean }) => {
      loginsCreated.push(email);
      loginCreatedVerified = emailVerified;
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
  target = null;
  login = { uid: "target", emailVerified: true, providerData: [{ providerId: "password" }] };
  passwordsSet = [];
  loginsCreated = [];
  loginCreatedVerified = undefined;
  firebaseCalls = [];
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
  assert.equal(loginCreatedVerified, false);
});

test("a full admin's new login is still marked verified", async () => {
  token = { uid: "u1", email: "admin@example.test", email_verified: true };
  row = userRow("admin", token.email);
  assert.equal((await call("POST", "/admin/users", { email: "new@example.test" })).status, 201);
  assert.equal(loginCreatedVerified, true);
});

for (const role of ["admin", "moderator"] as const) {
  test(`${role} row holding a founder email has no power under another verified email`, async () => {
    token = { uid: "u1", email: "mine@example.test", email_verified: true };
    row = userRow(role, FOUNDER.toUpperCase());
    for (const res of [await listUsers(), await setPassword()]) {
      assert.equal(res.status, 403);
      assert.equal(res.body.code, "email_unverified");
    }
    assert.deepEqual(passwordsSet, []);
    assert.equal(await roleSeen(), "user");
  });
}

test("only a full admin can suspend a founder who isn't promoted yet", async () => {
  const suspend = () => call("POST", "/admin/users/2/status", { status: "suspended" });
  token = { uid: "u1", email: "staff@example.test", email_verified: true };

  row = userRow("moderator", token.email);
  target = userRow("user", FOUNDER);
  assert.equal((await suspend()).status, 403);
  assert.equal(target.status, "active");
  target = userRow("user", "other@example.test");
  assert.equal((await suspend()).status, 200);

  row = userRow("admin", token.email);
  target = userRow("user", FOUNDER);
  assert.equal((await suspend()).status, 200);
  target = userRow("admin", FOUNDER);
  assert.equal((await suspend()).status, 403);
  target = null;
  assert.equal((await suspend()).status, 404);
});

test("setting a password on an unverified login removes other ways in first", async () => {
  token = { uid: "u1", email: FOUNDER, email_verified: true };
  login = {
    uid: "target",
    emailVerified: false,
    phoneNumber: "+15555550100",
    providerData: [{ providerId: "password" }, { providerId: "facebook.com" }, { providerId: "phone" }],
    multiFactor: { enrolledFactors: [{ uid: "f1" }] },
  };
  assert.equal((await setPassword()).status, 200);
  assert.deepEqual(firebaseCalls, [
    ["update", {
      password: "long-enough",
      providersToUnlink: ["facebook.com"],
      phoneNumber: null,
      multiFactor: { enrolledFactors: null },
    }],
    ["revoke"],
    ["update", { emailVerified: true }],
  ]);
});

test("setting a password on a verified login leaves linked methods alone", async () => {
  token = { uid: "u1", email: FOUNDER, email_verified: true };
  login = { uid: "target", emailVerified: true, providerData: [{ providerId: "google.com" }] };
  assert.equal((await setPassword()).status, 200);
  assert.deepEqual(firebaseCalls, [["update", { password: "long-enough" }]]);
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
