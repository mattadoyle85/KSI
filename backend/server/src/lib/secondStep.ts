// Two-step sign-in (authenticator app, "TOTP") for the whole Firebase project.
// Used by scripts/enableSecondStep.ts; kept apart so it can be tested.
import type { MultiFactorConfig, UpdateProjectConfigRequest } from "firebase-admin/auth";

/** The part of Firebase's projectConfigManager() used here. */
type ProjectConfigs = {
  getProjectConfig(): Promise<{ readonly multiFactorConfig?: MultiFactorConfig }>;
  updateProjectConfig(change: UpdateProjectConfigRequest): Promise<unknown>;
};

/** One line on the project's multi-factor settings. Holds no secrets. */
export function describeSecondStep(config: MultiFactorConfig | undefined): string {
  const totp = config?.providerConfigs?.find((p) => p.totpProviderConfig);
  const sms = config?.state === "ENABLED" && config.factorIds?.includes("phone");
  const intervals = totp?.totpProviderConfig?.adjacentIntervals ?? "default";
  return (
    `authenticator app: ${totp ? `${totp.state} (adjacentIntervals ${intervals})` : "not set up"}; ` +
    `text message: ${sms ? "ENABLED" : "DISABLED"}`
  );
}

export async function readSecondStep(configs: ProjectConfigs): Promise<MultiFactorConfig | undefined> {
  return (await configs.getProjectConfig()).multiFactorConfig;
}

/**
 * The SDK throws this when Firebase's reply has multi-factor settings but no
 * overall `state`, as can happen on a project where they've never been set.
 */
export function isUnreadableReply(e: unknown): boolean {
  return /Invalid multi-factor configuration response/i.test((e as Error)?.message ?? "");
}

/** Firebase may have acted: its reply made no sense to the SDK, or never arrived. */
function outcomeUnknown(e: unknown): boolean {
  const { code = "", message = "" } = (e ?? {}) as { code?: string; message?: string };
  return /INTERNAL ASSERT FAILED/.test(message) || code.startsWith("app/network-");
}

export const MAYBE_APPLIED =
  "The change may have been applied; check with second-step:status or the Firebase console.";

/**
 * Turn on TOTP, then read the settings back. `state` is the text message switch:
 * it's sent back as it was, because the SDK can't read a reply without it.
 */
export async function enableTotp(configs: ProjectConfigs): Promise<MultiFactorConfig | undefined> {
  const before = await readSecondStep(configs).catch((e: unknown) => {
    if (isUnreadableReply(e)) return undefined; // no state yet
    throw e;
  });
  try {
    await configs.updateProjectConfig({
      multiFactorConfig: {
        state: before?.state ?? "DISABLED",
        providerConfigs: [{ state: "ENABLED", totpProviderConfig: { adjacentIntervals: 1 } }],
      },
    });
  } catch (e: unknown) {
    if (outcomeUnknown(e)) throw new Error(MAYBE_APPLIED, { cause: e });
    throw e;
  }
  try {
    return await readSecondStep(configs);
  } catch (e: unknown) {
    throw new Error(MAYBE_APPLIED, { cause: e });
  }
}

export function totpEnabled(config: MultiFactorConfig | undefined): boolean {
  return Boolean(
    config?.providerConfigs?.some((p) => p.totpProviderConfig && p.state === "ENABLED")
  );
}

/** Firebase's refusals that mean the project isn't on Identity Platform yet. */
export function needsIdentityPlatform(e: unknown): boolean {
  const { code = "", message = "" } = (e ?? {}) as { code?: string; message?: string };
  return (
    ["auth/operation-not-allowed", "auth/configuration-not-found", "auth/billing-not-enabled"].includes(code) ||
    /identity platform|gcip|OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND|BILLING_NOT_ENABLED/i.test(message)
  );
}
