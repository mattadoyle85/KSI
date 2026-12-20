// Payout methods for the caller's charity — the bank accounts on its connected
// Stripe account. Empty until the charity finishes Connect onboarding (see
// POST /stripe-connect), which is also what the dashboard's "Connect payouts"
// CTA drives.
import { Router } from "express";
import type Stripe from "stripe";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { stripe } from "../stripe.js";
import { primaryCharityForUser } from "../lib/charityMembership.js";

export const payoutsRouter = Router();

// GET /payouts/methods — bank accounts on the charity's connected account.
payoutsRouter.get(
  "/payouts/methods",
  requireAuth,
  asyncHandler(async (req, res) => {
    const primary = await primaryCharityForUser(req.user!.id);
    if (!primary) {
      res.json([]);
      return;
    }
    if (primary.role !== "owner") {
      throw new HttpError(403, "only the organization's owner can view payout methods");
    }
    const charityId = primary.charityId;
    const c = await query<{ stripe_account_id: string | null }>(
      `select stripe_account_id from charities where id = $1`,
      [charityId]
    );
    const accountId = c.rows[0]?.stripe_account_id;
    if (!accountId) {
      res.json([]);
      return;
    }
    try {
      const ext = await stripe.accounts.listExternalAccounts(accountId, {
        object: "bank_account",
        limit: 10,
      });
      const methods = (ext.data as Stripe.BankAccount[]).map((b) => ({
        type: "bank",
        brand: b.bank_name ?? "Bank",
        last4: b.last4 ?? "",
        default: b.default_for_currency === true,
      }));
      res.json(methods);
    } catch (e) {
      // No bank yet / onboarding incomplete — the dashboard shows the connect CTA.
      console.error("[payouts] listExternalAccounts failed:", e);
      res.json([]);
    }
  })
);
