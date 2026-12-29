// Shared Stripe Connect onboarding: create the Express connected account for a
// charity if it doesn't have one yet, then mint a one-time account-onboarding
// link. Used by both the charity's self-serve route (`POST /stripe-connect`) and
// the admin approve handler (`POST /admin/organizations/:id/approve`) so there is
// a single implementation of "give this charity a Stripe account + a link".
import { query } from "../db.js";
import { createConnectedAccount, createOnboardingLink } from "./connectAccountV2.js";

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
    // Account creation + onboarding both go through the Accounts v2 API (the
    // legacy v1 methods are rejected by this platform). v2's `recipient`
    // configuration requires contact_email, which we guard for above.
    accountId = await createConnectedAccount({
      contactEmail,
      country: charity.country || "US",
      charityId: charity.id,
      charityName: charity.name,
    });
    created = true;
    await query(`update charities set stripe_account_id = $1 where id = $2`, [accountId, charity.id]);
  }

  // v2 Account Links (not the v1 accountLinks.create, which doesn't natively
  // support a v2 account's merchant/recipient configurations). Single-use + short-lived.
  const url = await createOnboardingLink(accountId);

  return { url, accountId, created };
}
