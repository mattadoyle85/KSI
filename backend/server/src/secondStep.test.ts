// The project-wide switch for authenticator codes, against a stand-in for Firebase.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { MultiFactorConfig, UpdateProjectConfigRequest } from "firebase-admin/auth";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import {
  describeSecondStep,
  enableTotp,
  isUnreadableReply,
  MAYBE_APPLIED,
  needsIdentityPlatform,
  readSecondStep,
  totpEnabled,
} from "./lib/secondStep.js";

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
        state: "ENABLED",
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

// Below, the real SDK builds the requests and reads the replies; only the HTTP
// client underneath is replaced.
type Sent = { method: string; url: string; data?: Record<string, unknown> };

async function withSdk(
  replies: (Record<string, unknown> | Error)[],
  run: (configs: ReturnType<ReturnType<typeof getAuth>["projectConfigManager"]>) => Promise<void>
): Promise<Sent[]> {
  const sent: Sent[] = [];
  const app = initializeApp(
    { projectId: "test", credential: { getAccessToken: async () => ({ access_token: "t", expires_in: 3600 }) } },
    "second-step-test"
  );
  try {
    const configs = getAuth(app).projectConfigManager();
    const handler = (configs as unknown as { authRequestHandler: { httpClient: object } }).authRequestHandler;
    handler.httpClient = {
      send: async (request: Sent) => {
        sent.push(request);
        const reply = replies.shift();
        if (!reply) throw new Error("unexpected request");
        if (reply instanceof Error) throw reply;
        return { status: 200, headers: {}, isJson: () => true, data: { name: "projects/test/config", ...reply } };
      },
    };
    await run(configs);
  } finally {
    await deleteApp(app);
  }
  return sent;
}
const TOTP = { state: "ENABLED", totpProviderConfig: { adjacentIntervals: 1 } };

for (const [name, first, state] of [
  ["text messages on", { mfa: { state: "ENABLED", enabledProviders: ["PHONE_SMS"] } }, "ENABLED"],
  ["no multi-factor settings", {}, "DISABLED"],
  ["settings without a state", { mfa: {} }, "DISABLED"],
] as const) {
  test(`real SDK: enabling with ${name} sends state ${state}`, async () => {
    const after = { mfa: { ...("mfa" in first ? first.mfa : {}), state, providerConfigs: [TOTP] } };
    const sent = await withSdk([first, after, after], async (configs) => {
      assert.equal(totpEnabled(await enableTotp(configs)), true);
    });
    assert.deepEqual(sent.map((r) => r.method), ["GET", "PATCH", "GET"]);
    assert.deepEqual(sent[1]!.data, { mfa: { state, providerConfigs: [TOTP] } });
    // Only these fields are changed, so the list of text message factors stays.
    const mask = new URL(sent[1]!.url).searchParams.get("updateMask");
    assert.equal(mask, "mfa.state,mfa.providerConfigs");
  });
}

test("real SDK: a reply it can't read after the update says the change may be live", async () => {
  await withSdk([{}, { mfa: {} }], async (configs) => {
    await assert.rejects(enableTotp(configs), { message: MAYBE_APPLIED });
  });
  const timeout = Object.assign(new Error("timed out"), { code: "app/network-timeout" });
  await withSdk([{}, timeout], async (configs) => {
    await assert.rejects(enableTotp(configs), { message: MAYBE_APPLIED });
  });
  await withSdk([{}, { mfa: { state: "DISABLED" } }, { mfa: {} }], async (configs) => {
    await assert.rejects(enableTotp(configs), { message: MAYBE_APPLIED });
  });
});

test("real SDK: a plain refusal of the update is passed on as it is", async () => {
  const refusal = Object.assign(new Error("OPERATION_NOT_ALLOWED"), { code: "auth/operation-not-allowed" });
  await withSdk([{}, refusal], async (configs) => {
    await assert.rejects(enableTotp(configs), needsIdentityPlatform);
  });
});

test("real SDK: other read failures stop before anything is changed", async () => {
  const sent = await withSdk([new Error("network down")], async (configs) => {
    await assert.rejects(enableTotp(configs), /network down/);
  });
  assert.equal(sent.length, 1);
  await withSdk([{ mfa: {} }], async (configs) => {
    await assert.rejects(readSecondStep(configs), isUnreadableReply);
  });
});
