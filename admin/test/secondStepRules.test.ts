import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkFromBody,
  checkFromFailure,
  checkFromRefusal,
  cleanCode,
  codeProblem,
  gateScreen,
  setupProblem,
  type SecondStepCheck,
} from "../src/lib/secondStepRules.ts";

const known = (required: boolean, active: boolean): SecondStepCheck => ({
  state: "known",
  required,
  active,
  canReset: false,
});
const base = {
  loading: false,
  signedIn: true,
  allowed: true,
  check: known(false, false),
  enrolled: false,
  setupRequested: false,
};

test("sign-in and allowlist come before the second step", () => {
  assert.equal(gateScreen({ ...base, loading: true }), "loading");
  assert.equal(gateScreen({ ...base, signedIn: false }), "login");
  assert.equal(gateScreen({ ...base, allowed: false, setupRequested: true }), "not-authorized");
});

test("the console never shows while the check is running", () => {
  for (const enrolled of [true, false])
    for (const setupRequested of [true, false])
      assert.equal(gateScreen({ ...base, check: { state: "checking" }, enrolled, setupRequested }), "loading");
});

test("required: set up, sign in again, or console", () => {
  assert.equal(gateScreen({ ...base, check: known(true, false) }), "setup");
  assert.equal(gateScreen({ ...base, check: known(true, false), enrolled: true }), "sign-in-again");
  assert.equal(gateScreen({ ...base, check: known(true, true), enrolled: true }), "console");
});

test("not required: console, with set-up only when asked for", () => {
  assert.equal(gateScreen(base), "console");
  assert.equal(gateScreen({ ...base, enrolled: true }), "console");
  assert.equal(gateScreen({ ...base, setupRequested: true }), "setup");
  assert.equal(gateScreen({ ...base, setupRequested: true, enrolled: true }), "console");
});

test("a failed check doesn't lock the admin out; an unverified email does stop them", () => {
  assert.equal(gateScreen({ ...base, check: { state: "unknown" } }), "console");
  assert.equal(gateScreen({ ...base, check: { state: "email-unverified" } }), "verify-email");
});

test("reading the server's answer", () => {
  assert.deepEqual(checkFromBody({ required: true, active: false, canReset: true }), {
    state: "known", required: true, active: false, canReset: true,
  });
  assert.deepEqual(checkFromBody({}), { state: "unknown" });
  assert.deepEqual(checkFromBody(null), { state: "unknown" });
  assert.deepEqual(checkFromFailure(404, undefined), known(false, false));
  for (const status of [0, 401, 403, 500, 503, undefined])
    assert.deepEqual(checkFromFailure(status, undefined), { state: "unknown" });
  assert.deepEqual(checkFromFailure(403, "second_factor_required"), known(true, false));
  assert.deepEqual(checkFromFailure(403, "email_unverified"), { state: "email-unverified" });
  assert.equal(checkFromRefusal("something_else"), null);
});

test("codes keep digits only, six at most", () => {
  assert.equal(cleanCode("12 34-5x6789"), "123456");
  assert.equal(cleanCode("abc"), "");
});

test("errors lead to the right next move", () => {
  assert.equal(codeProblem("auth/invalid-verification-code").next, "stay");
  assert.equal(codeProblem("auth/too-many-requests").next, "stay");
  assert.equal(codeProblem("auth/code-expired").next, "restart");
  assert.equal(codeProblem("auth/invalid-multi-factor-session").next, "restart");
  assert.equal(setupProblem("auth/requires-recent-login").next, "sign-in");
  assert.equal(setupProblem("auth/code-expired").next, "restart");
  assert.match(setupProblem("auth/operation-not-allowed").text, /switched on yet/);
  assert.match(setupProblem("auth/unverified-email").text, /verified/);
});
