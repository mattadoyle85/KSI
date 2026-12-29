// Stripe Connect onboarding for charities. The organization's owner (or a
// platform admin) starts onboarding; we create an Express connected account,
// remember its id, and hand back a one-time account link the app opens in a
// browser. Onboarding is the money path, so only owners (not members) may run
// it — membership is checked against charity_members.
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { membershipRole, primaryCharityForUser } from "../lib/charityMembership.js";
import { syncCharityAccount } from "../lib/syncCharityAccount.js";
import { startCharityOnboarding } from "../lib/connectOnboarding.js";
import { retrieveReadiness } from "../lib/connectAccountV2.js";

export const connectRouter = Router();

type CharityRow = {
  id: string;
  name: string;
  country: string | null;
  status: string;
  stripe_account_id: string | null;
  charges_enabled: boolean;
  payouts_enabled: boolean;
};

async function loadCharity(id: string): Promise<CharityRow> {
  const r = await query<CharityRow>(
    `select id, name, country, status, stripe_account_id, charges_enabled, payouts_enabled
       from charities where id = $1`,
    [id]
  );
  if (!r.rowCount) throw new HttpError(404, "charity not found");
  return r.rows[0]!;
}

// POST /stripe-connect  { charityId } -> { url, accountId }
connectRouter.post(
  "/stripe-connect",
  requireAuth,
  asyncHandler(async (req, res) => {
    // The org dashboard omits charityId — fall back to the charity this user runs.
    const charityId = String(req.body?.charityId ?? "") || (await primaryCharityForUser(req.user!.id))?.charityId || "";
    if (!charityId) throw new HttpError(400, "no charity to onboard");

    // Onboarding moves money, so only the org's owner may start it. Platform
    // admins keep full access.
    const isPlatformAdmin = req.user!.role === "admin" || req.user!.role === "moderator";
    if (!isPlatformAdmin && (await membershipRole(req.user!.id, charityId)) !== "owner") {
      throw new HttpError(403, "only the organization's owner can set up Stripe payouts");
    }

    const charity = await loadCharity(charityId);

    // Approval is the unlock: a charity can only start taking money once an admin
    // has approved its application. (The admin approve handler also kicks off
    // onboarding, so this is the belt-and-suspenders gate for the self-serve path.)
    if (charity.status !== "approved") {
      throw new HttpError(403, "charity must be approved before Stripe onboarding");
    }

    const { url, accountId } = await startCharityOnboarding(charity, req.user!.email);
    res.json({ url, accountId });
  })
);

// GET /stripe-connect/status[?charityId=...] -> onboarding state
connectRouter.get(
  "/stripe-connect/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    // Like the POST above: the app doesn't know its charity id.
    const charityId = String(req.query.charityId ?? "") || (await primaryCharityForUser(req.user!.id))?.charityId || "";
    if (!charityId) throw new HttpError(400, "charityId required");

    // Reading status is allowed for any linked user (owner OR member). Platform
    // admins keep full access.
    const isPlatformAdmin = req.user!.role === "admin" || req.user!.role === "moderator";
    if (!isPlatformAdmin && (await membershipRole(req.user!.id, charityId)) === null) {
      throw new HttpError(403, "not allowed to view this organization");
    }

    const charity = await loadCharity(charityId);
    if (!charity.stripe_account_id) {
      return res.json({ onboarded: false, chargesEnabled: false, payoutsEnabled: false });
    }
    // Read readiness from the v2 account's capability statuses, then cache it on
    // the charity (this also backfills a missed webhook).
    const readiness = await retrieveReadiness(charity.stripe_account_id);
    await syncCharityAccount(charity.stripe_account_id, readiness.chargesEnabled, readiness.payoutsEnabled);
    res.json({
      onboarded: readiness.onboarded,
      chargesEnabled: readiness.chargesEnabled,
      payoutsEnabled: readiness.payoutsEnabled,
      accountId: charity.stripe_account_id,
    });
  })
);
