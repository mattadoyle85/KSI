import type Stripe from "stripe";
import { query } from "../db.js";

/**
 * Copy a connected account's charges/payouts state from Stripe onto the charity
 * that owns it. Donations are refused until `charges_enabled` is true, so this
 * runs both on the `account.updated` webhook and whenever onboarding status is
 * checked (which covers a missed or misconfigured webhook).
 */
export async function syncCharityAccount(account: Stripe.Account): Promise<void> {
  await query(
    `update charities
        set charges_enabled = $1,
            payouts_enabled = $2,
            verified_at = case when $1 and verified_at is null then now() else verified_at end
      where stripe_account_id = $3`,
    [account.charges_enabled === true, account.payouts_enabled === true, account.id]
  );
}
