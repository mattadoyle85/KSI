import { query } from "../db.js";

/**
 * Copy a connected account's readiness onto the charity that owns it. Donations
 * are refused until `charges_enabled` is true, so this runs both on the account
 * webhook and whenever onboarding status is checked (which covers a missed or
 * misconfigured webhook).
 *
 * Readiness is derived from the v2 account's capability statuses by the caller
 * (see connectAccountV2.retrieveReadiness) — v2 accounts have no top-level
 * charges_enabled/payouts_enabled flags.
 */
export async function syncCharityAccount(
  accountId: string,
  chargesEnabled: boolean,
  payoutsEnabled: boolean
): Promise<void> {
  await query(
    `update charities
        set charges_enabled = $1,
            payouts_enabled = $2,
            verified_at = case when $1 and verified_at is null then now() else verified_at end
      where stripe_account_id = $3`,
    [chargesEnabled, payoutsEnabled, accountId]
  );
}
