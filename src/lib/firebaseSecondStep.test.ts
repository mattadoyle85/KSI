// Run: npx tsx --test src/lib/firebaseSecondStep.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCode, createSignInHold, mustStartAgain, pickTotpHint } from "./firebaseSecondStep";

test("codes keep digits only, six at most", () => {
  assert.equal(cleanCode("123 456"), "123456");
  assert.equal(cleanCode("12a-3"), "123");
  assert.equal(cleanCode("12345678"), "123456");
  assert.equal(cleanCode(""), "");
});

test("picks the authenticator app, or nothing if there isn't one", () => {
  const phone = { factorId: "phone", uid: "p" };
  const totp = { factorId: "totp", uid: "t" };
  assert.equal(pickTotpHint([phone, totp]), totp);
  assert.equal(pickTotpHint([phone]), null);
  assert.equal(pickTotpHint([]), null);
});

test("only a dead session means starting again", () => {
  assert.equal(mustStartAgain("auth/invalid-multi-factor-session"), true);
  assert.equal(mustStartAgain("auth/code-expired"), true);
  assert.equal(mustStartAgain("auth/invalid-verification-code"), false);
  assert.equal(mustStartAgain("auth/too-many-requests"), false);
  assert.equal(mustStartAgain("auth/network-request-failed"), false);
});

test("leaving login for the code step keeps Google; it links after the code, to the same email only", () => {
  const hold = createSignInHold<string, string>();
  hold.google.hold("ann@example.org", "cred");
  hold.holdStep("step");
  hold.leaveLogin();
  hold.dropStep();
  assert.equal(hold.google.takeFor("ann@example.org"), "cred");

  hold.google.hold("ann@example.org", "cred");
  hold.holdStep("step");
  hold.leaveLogin();
  assert.equal(hold.google.takeFor("bob@example.org"), null);
  assert.equal(hold.google.email(), null);
});

test("leaving login any other way drops Google", () => {
  const hold = createSignInHold<string, string>();
  hold.google.hold("ann@example.org", "cred");
  hold.leaveLogin();
  assert.equal(hold.google.email(), null);
});

test("backing out of the code step drops both", () => {
  const hold = createSignInHold<string, string>();
  hold.google.hold("ann@example.org", "cred");
  hold.holdStep("step");
  hold.leaveLogin();
  hold.dropAll();
  assert.equal(hold.step(), null);
  assert.equal(hold.google.takeFor("ann@example.org"), null);
});
