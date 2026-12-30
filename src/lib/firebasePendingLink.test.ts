// Run: npx tsx --test src/lib/firebasePendingLink.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPendingLink, sameEmail } from "./firebasePendingLink";

test("emails match regardless of case and surrounding spaces, never when blank", () => {
  assert.equal(sameEmail(" Ann@Example.org", "ann@example.org "), true);
  assert.equal(sameEmail("ann@example.org", "bob@example.org"), false);
  assert.equal(sameEmail("ann+x@example.org", "ann@example.org"), false);
  assert.equal(sameEmail("", ""), false);
  assert.equal(sameEmail(null, undefined), false);
});

test("nothing waiting: nothing to link", () => {
  const link = createPendingLink<string>();
  assert.equal(link.email(), null);
  assert.equal(link.takeFor("ann@example.org"), null);
});

test("same email gets the credential, once only", () => {
  const link = createPendingLink<string>();
  link.hold("Ann@example.org ", "cred");
  assert.equal(link.email(), "Ann@example.org");
  assert.equal(link.takeFor("ann@example.org"), "cred");
  assert.equal(link.email(), null);
  assert.equal(link.takeFor("ann@example.org"), null);
});

test("a different email gets nothing and the credential is forgotten", () => {
  const link = createPendingLink<string>();
  link.hold("ann@example.org", "cred");
  assert.equal(link.takeFor("bob@example.org"), null);
  assert.equal(link.takeFor("ann@example.org"), null);
});

test("an account with no email gets nothing and the credential is forgotten", () => {
  const link = createPendingLink<string>();
  link.hold("ann@example.org", "cred");
  assert.equal(link.takeFor(null), null);
  assert.equal(link.takeFor("ann@example.org"), null);
});

test("backing out drops it", () => {
  const link = createPendingLink<string>();
  link.hold("ann@example.org", "cred");
  link.drop();
  assert.equal(link.email(), null);
  assert.equal(link.takeFor("ann@example.org"), null);
});

test("a newer attempt replaces the older one", () => {
  const link = createPendingLink<string>();
  link.hold("ann@example.org", "old");
  link.hold("bob@example.org", "new");
  assert.equal(link.takeFor("bob@example.org"), "new");
});
