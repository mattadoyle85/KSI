// Stripe Accounts v2 helpers for Connect onboarding.
//
// KSI's Stripe platform requires the Accounts v2 API for new Connect accounts
// (the legacy v1 `stripe.accounts.create` is rejected). The installed stripe-node
// SDK predates the v2 *account* resources, so we call the v2 REST endpoints
// directly with fetch. Everything v2-account-shaped lives here so there is one
// place that knows the v2 request/response shapes.
//
// Donations are **destination charges** (the platform creates the PaymentIntent
// and routes funds to the charity via transfer_data.destination), so what a
// charity needs to *receive* a donation is the recipient `stripe_transfers`
// capability — NOT its own card_payments. Readiness is therefore read from the
// v2 capability statuses, not a v1 top-level `charges_enabled` flag (v2 accounts
// don't have one).
import { env } from "../env.js";

// Stripe API version that exposes the Accounts v2 endpoints (/v2/core/*).
const STRIPE_V2_VERSION = "2026-12-16.endive";

async function v2Request<T>(path: string, method: "GET" | "POST", body?: unknown): Promise<T> {
  const resp = await fetch(`https://api.stripe.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.stripeSecretKey}`,
      "Stripe-Version": STRIPE_V2_VERSION,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!resp.ok) {
    const detail = await resp.text().catch(() => "");
    throw new Error(`Stripe v2 ${method} ${path} failed (${resp.status}): ${detail.slice(0, 600)}`);
  }
  return (await resp.json()) as T;
}

/**
 * Create a connected account for a charity (merchant + recipient configurations,
 * requesting card_payments and stripe_transfers). Returns the `acct_…` id.
 */
export async function createConnectedAccount(params: {
  contactEmail: string;
  country: string;
  charityId: string;
  charityName: string;
}): Promise<string> {
  const account = await v2Request<{ id: string }>("/v2/core/accounts", "POST", {
    contact_email: params.contactEmail,
    identity: { country: params.country.toUpperCase() },
    dashboard: "express",
    defaults: {
      responsibilities: { fees_collector: "application", losses_collector: "application" },
    },
    configuration: {
      merchant: { capabilities: { card_payments: { requested: true } } },
      recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
    },
    metadata: { charityId: params.charityId, charityName: params.charityName },
  });
  return account.id;
}

/**
 * Create a single-use hosted onboarding link for a v2 account. Uses the v2
 * Account Links API (the v1 `accountLinks.create` doesn't natively support a v2
 * account's merchant/recipient configurations). `eventually_due` collects all
 * requirements up front, including the payout bank account.
 */
export async function createOnboardingLink(accountId: string): Promise<string> {
  const link = await v2Request<{ url: string }>("/v2/core/account_links", "POST", {
    account: accountId,
    use_case: {
      type: "account_onboarding",
      account_onboarding: {
        refresh_url: env.connectRefreshUrl,
        return_url: env.connectReturnUrl,
        collection_options: { fields: "eventually_due" },
      },
    },
  });
  return link.url;
}

export type AccountReadiness = {
  /** Meaningfully onboarded: at least one requested capability is active. */
  onboarded: boolean;
  /** Can receive donations: the recipient `stripe_transfers` capability is active
   * (what a destination charge needs). This maps to charities.charges_enabled. */
  chargesEnabled: boolean;
  /** Can be paid out to a bank: the payouts capability is active. */
  payoutsEnabled: boolean;
};

type CapabilityStatus = { status?: string } | undefined;
type V2Account = {
  id: string;
  configuration?: {
    merchant?: { capabilities?: { card_payments?: CapabilityStatus; payouts?: CapabilityStatus } };
    recipient?: {
      capabilities?: {
        stripe_balance?: { stripe_transfers?: CapabilityStatus; payouts?: CapabilityStatus };
        payouts?: CapabilityStatus;
      };
    };
  };
  // Present when `requirements` is in the include list. `minimum_deadline` is
  // null once nothing is currently due (the v2 analogue of details_submitted).
  requirements?: { summary?: { minimum_deadline?: unknown } };
};

const isActive = (c: CapabilityStatus): boolean => c?.status === "active";

/**
 * Retrieve a v2 account and derive its donation/payout readiness from the
 * capability statuses. Configurations and requirements are null unless requested
 * via `include`.
 */
export async function retrieveReadiness(accountId: string): Promise<AccountReadiness> {
  const qs = ["configuration.merchant", "configuration.recipient", "requirements"]
    .map((v) => `include=${encodeURIComponent(v)}`)
    .join("&");
  const account = await v2Request<V2Account>(
    `/v2/core/accounts/${encodeURIComponent(accountId)}?${qs}`,
    "GET"
  );
  const recipient = account.configuration?.recipient?.capabilities;
  const merchant = account.configuration?.merchant?.capabilities;

  // Donations are destination charges → the charity only needs to receive funds
  // into its Stripe balance (recipient stripe_transfers).
  const transfersActive = isActive(recipient?.stripe_balance?.stripe_transfers);
  const cardPaymentsActive = isActive(merchant?.card_payments);
  // The payouts capability is auto-provisioned when stripe_transfers is requested
  // (a Stripe balance is created). Its exact nesting varies, so check the plausible
  // locations rather than assume one.
  const payoutsActive =
    isActive(recipient?.stripe_balance?.payouts) ||
    isActive(recipient?.payouts) ||
    isActive(merchant?.payouts);

  // "Onboarded" = the hosted form is complete (nothing currently due) — the v2
  // equivalent of the old details_submitted. Fall back to any-capability-active
  // if requirements weren't returned.
  const summary = account.requirements?.summary;
  const onboarded = summary
    ? summary.minimum_deadline == null
    : transfersActive || cardPaymentsActive || payoutsActive;

  return {
    chargesEnabled: transfersActive,
    payoutsEnabled: payoutsActive,
    onboarded,
  };
}
