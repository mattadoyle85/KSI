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
let passwordsSet: string[];
let loginsCreated: string[];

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
    getUserByEmail: async () => ({ uid: "target" }),
    updateUser: async (uid: string) => void passwordsSet.push(uid),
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
