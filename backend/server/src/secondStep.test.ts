// The project-wide switch for authenticator codes, against a stand-in for Firebase.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { MultiFactorConfig, UpdateProjectConfigRequest } from "firebase-admin/auth";
import { describeSecondStep, enableTotp, needsIdentityPlatform, totpEnabled } from "./lib/secondStep.js";

function fakeProject(config?: MultiFactorConfig) {
  const updates: UpdateProjectConfigRequest[] = [];
  const get = async () => ({ multiFactorConfig: config });
  return {
    updates,
    getProjectConfig: get,
    updateProjectConfig: async (change: UpdateProjectConfigRequest) => {
      updates.push(change);
      // Firebase changes only the fields it's sent.
      config = { ...config, ...change.multiFactorConfig } as MultiFactorConfig;
      return get();
    },
  };
}

test("enabling TOTP keeps the text message settings", async () => {
  const project = fakeProject({ state: "ENABLED", factorIds: ["phone"] });
  const now = await enableTotp(project);
  assert.deepEqual(project.updates, [
    {
      multiFactorConfig: {
        providerConfigs: [{ state: "ENABLED", totpProviderConfig: { adjacentIntervals: 1 } }],
      },
    },
  ]);
  assert.equal(totpEnabled(now), true);
  assert.equal(
    describeSecondStep(now),
    "authenticator app: ENABLED (adjacentIntervals 1); text message: ENABLED"
  );
});

test("enabling TOTP works from nothing and can be repeated", async () => {
  const project = fakeProject();
  assert.equal(describeSecondStep(undefined), "authenticator app: not set up; text message: DISABLED");
  assert.equal(totpEnabled(await enableTotp(project)), true);
  assert.equal((await enableTotp(project))?.providerConfigs?.length, 1);
});

test("a project not on Identity Platform is recognised", () => {
  assert.equal(needsIdentityPlatform({ code: "auth/operation-not-allowed" }), true);
  assert.equal(needsIdentityPlatform(new Error("OPERATION_NOT_ALLOWED : TOTP")), true);
  assert.equal(needsIdentityPlatform({ code: "auth/insufficient-permission", message: "no" }), false);
  assert.equal(needsIdentityPlatform(undefined), false);
});
