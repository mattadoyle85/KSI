// Shared Stripe Connect onboarding: create the Express connected account for a
// charity if it doesn't have one yet, then mint a one-time account-onboarding
// link. Used by both the charity's self-serve route (`POST /stripe-connect`) and
// the admin approve handler (`POST /admin/organizations/:id/approve`) so there is
// a single implementation of "give this charity a Stripe account + a link".
import { query } from "../db.js";
import { stripe } from "../stripe.js";
import { env } from "../env.js";

// Stripe API version that exposes the Accounts v2 endpoint (/v2/core/accounts).
const STRIPE_V2_VERSION = "2026-12-16.endive";

export type OnboardingCharity = {
  id: string;
  name: string;
  country: string | null;
  stripe_account_id: string | null;
};

export type OnboardingResult = {
  /** One-time hosted onboarding URL the org opens to finish Stripe setup. */
  url: string;
  /** The connected account id (`acct_…`), created here or reused. */
  accountId: string;
  /** True when this call created the account (vs. reusing an existing one). */
  created: boolean;
};

/**
 * Ensure the charity has an Express connected account and return a fresh
 * onboarding link. Idempotent: if `stripe_account_id` is already set we reuse it
 * and only create a new account link (links are single-use and expire).
 */
export async function startCharityOnboarding(
  charity: OnboardingCharity,
  email?: string | null
): Promise<OnboardingResult> {
  let accountId = charity.stripe_account_id;
  let created = false;

  if (!accountId) {
    // Stripe refuses a transfers-capable account without a contact email, so fail
    // early with a clear message instead of Stripe's opaque validation error.
    const contactEmail = (email ?? "").trim();
    if (!contactEmail) {
      throw new Error("A contact email is required to create the organisation's Stripe account.");
    }
    // Stripe requires the Accounts v2 API (POST /v2/core/accounts) for new Connect
    // integrations on this platform — the legacy v1 stripe.accounts.create is
    // rejected. We call v2 directly because the installed SDK predates its account
    // methods; the resulting acct_… id still works with the v1 endpoints below
    // (account links, the account.updated webhook, and donation destination
    // charges), so only account creation changes. v2's `recipient` configuration
    // requires contact_email, which we guard for above.
    const resp = await fetch("https://api.stripe.com/v2/core/accounts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.stripeSecretKey}`,
        "Stripe-Version": STRIPE_V2_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contact_email: contactEmail,
        identity: { country: (charity.country || "US").toUpperCase() },
        dashboard: "express",
        defaults: {
          responsibilities: { fees_collector: "application", losses_collector: "application" },
        },
        configuration: {
          merchant: { capabilities: { card_payments: { requested: true } } },
          recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
        },
        metadata: { charityId: charity.id, charityName: charity.name },
      }),
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => "");
      throw new Error(`Stripe account creation failed (${resp.status}): ${detail.slice(0, 600)}`);
    }
    const account = (await resp.json()) as { id: string };
    accountId = account.id;
    created = true;
    await query(`update charities set stripe_account_id = $1 where id = $2`, [accountId, charity.id]);
  }

  const link = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: env.connectRefreshUrl,
    return_url: env.connectReturnUrl,
    type: "account_onboarding",
  });

  return { url: link.url, accountId, created };
}
