// Stripe Connect onboarding for charities. A charity admin (or platform admin)
// starts onboarding; we create an Express connected account, remember its id,
// and hand back a one-time account link the app opens in a browser.
import { Router } from "express";
import { query } from "../db.js";
import { stripe } from "../stripe.js";
import { env } from "../env.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { charityForUser } from "../lib/charityForUser.js";
import { syncCharityAccount } from "../lib/syncCharityAccount.js";

export const connectRouter = Router();

type CharityRow = {
  id: string;
  name: string;
  country: string | null;
  stripe_account_id: string | null;
  charges_enabled: boolean;
  payouts_enabled: boolean;
};

async function loadCharity(id: string): Promise<CharityRow> {
  const r = await query<CharityRow>(
    `select id, name, country, stripe_account_id, charges_enabled, payouts_enabled
       from charities where id = $1`,
    [id]
  );
  if (!r.rowCount) throw new HttpError(404, "charity not found");
  return r.rows[0]!;
}

// Only a platform admin or an admin OF that charity may onboard it. For the
// scaffold we accept platform admins and charity_admin role holders; a full
// build would join a charity_members table.
function canManageCharity(role: string): boolean {
  return role === "admin" || role === "moderator" || role === "charity_admin";
}

// POST /stripe-connect  { charityId } -> { url, accountId }
connectRouter.post(
  "/stripe-connect",
  requireAuth,
  asyncHandler(async (req, res) => {
    // The org dashboard omits charityId — fall back to the charity this user runs.
    const charityId = String(req.body?.charityId ?? "") || (await charityForUser(req.user!.id)) || "";
    if (!charityId) throw new HttpError(400, "no charity to onboard");
    if (!canManageCharity(req.user!.role)) throw new HttpError(403, "not allowed to onboard this charity");

    const charity = await loadCharity(charityId);

    let accountId = charity.stripe_account_id;
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: "express",
        country: (charity.country || "US").toUpperCase(),
        email: req.user!.email ?? undefined,
        business_type: "non_profit",
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        metadata: { charityId: charity.id, charityName: charity.name },
      });
      accountId = account.id;
      await query(`update charities set stripe_account_id = $1 where id = $2`, [accountId, charity.id]);
    }

    const link = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: env.connectRefreshUrl,
      return_url: env.connectReturnUrl,
      type: "account_onboarding",
    });

    res.json({ url: link.url, accountId });
  })
);

// GET /stripe-connect/status[?charityId=...] -> onboarding state
connectRouter.get(
  "/stripe-connect/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    // Like the POST above: the app doesn't know its charity id.
    const charityId = String(req.query.charityId ?? "") || (await charityForUser(req.user!.id)) || "";
    if (!charityId) throw new HttpError(400, "charityId required");
    const charity = await loadCharity(charityId);
    if (!charity.stripe_account_id) {
      return res.json({ onboarded: false, chargesEnabled: false, payoutsEnabled: false });
    }
    const account = await stripe.accounts.retrieve(charity.stripe_account_id);
    await syncCharityAccount(account);
    res.json({
      onboarded: account.details_submitted === true,
      chargesEnabled: account.charges_enabled === true,
      payoutsEnabled: account.payouts_enabled === true,
      accountId: charity.stripe_account_id,
    });
  })
);
