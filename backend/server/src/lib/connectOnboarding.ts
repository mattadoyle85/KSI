// Shared Stripe Connect onboarding: create the Express connected account for a
// charity if it doesn't have one yet, then mint a one-time account-onboarding
// link. Used by both the charity's self-serve route (`POST /stripe-connect`) and
// the admin approve handler (`POST /admin/organizations/:id/approve`) so there is
// a single implementation of "give this charity a Stripe account + a link".
import { query } from "../db.js";
import { stripe } from "../stripe.js";
import { env } from "../env.js";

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
    const account = await stripe.accounts.create({
      type: "express",
      country: (charity.country || "US").toUpperCase(),
      email: contactEmail,
      business_type: "non_profit",
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      metadata: { charityId: charity.id, charityName: charity.name },
    });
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
