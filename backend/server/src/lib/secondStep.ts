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
 * Turn on TOTP, then read the settings back. Only providerConfigs is sent, so
 * Firebase leaves the other multi-factor settings (text message) as they are.
 */
export async function enableTotp(configs: ProjectConfigs): Promise<MultiFactorConfig | undefined> {
  await configs.updateProjectConfig({
    multiFactorConfig: {
      providerConfigs: [{ state: "ENABLED", totpProviderConfig: { adjacentIntervals: 1 } }],
    } as MultiFactorConfig, // the type insists on `state`, which is the SMS switch
  });
  return readSecondStep(configs);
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
