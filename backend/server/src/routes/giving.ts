// Donations. A signed-in donor gives to a campaign; we create a Stripe
// PaymentIntent as a destination charge (money routed to the charity's connected
// account, KSI keeps an application fee) and record a pending donation. The
// webhook promotes it to succeeded and bumps the campaign total.
import { Router } from "express";
import { query } from "../db.js";
import { stripe, platformFeeCents, estimatedStripeFeeCents } from "../stripe.js";
import { env } from "../env.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { getOrCreateStripeCustomer } from "../customers.js";

export const givingRouter = Router();

type CampaignRow = {
  id: string;
  charity_id: string;
  currency: string;
  stripe_account_id: string | null;
  charges_enabled: boolean;
};

// POST /campaigns/:id/donate
//   { amountCents, feeCovered?, anonymous?, message? }
// -> { clientSecret, donationId, chargedCents, feeCents, status }
givingRouter.post(
  "/campaigns/:id/donate",
  requireAuth,
  asyncHandler(async (req, res) => {
    const campaignId = req.params.id;
    const amountCents = Math.round(Number(req.body?.amountCents));
    const feeCovered = req.body?.feeCovered === true;
    const anonymous = req.body?.anonymous === true;
    const message: string | null = req.body?.message ? String(req.body.message).slice(0, 500) : null;
    const receiptEmail: string | null =
      typeof req.body?.receiptEmail === "string" && req.body.receiptEmail.includes("@")
        ? req.body.receiptEmail.trim().slice(0, 200)
        : null;

    if (!Number.isFinite(amountCents) || amountCents < 100) {
      throw new HttpError(400, "amountCents must be at least 100");
    }

    const r = await query<CampaignRow>(
      `select c.id, c.charity_id, c.currency,
              ch.stripe_account_id, ch.charges_enabled
         from campaigns c
         join charities ch on ch.id = c.charity_id
        where c.id = $1`,
      [campaignId]
    );
    if (!r.rowCount) throw new HttpError(404, "campaign not found");
    const campaign = r.rows[0]!;
    if (!campaign.stripe_account_id || !campaign.charges_enabled) {
      throw new HttpError(409, "charity is not ready to accept donations yet");
    }

    // Donor can optionally gross up to cover Stripe's processing fee.
    const coverCents = feeCovered ? estimatedStripeFeeCents(amountCents) : 0;
    const chargedCents = amountCents + coverCents;
    // Application fee (what Stripe routes back to the platform out of the charge):
    // KSI's 1% platform fee PLUS the card processing fee. Stripe deducts its real
    // fee from the platform's settlement, so the platform nets ~1% and the charity
    // receives the gift minus the card fee (or the full gift minus 1% when the
    // donor covers fees, since they add coverCents on top).
    const applicationFee = platformFeeCents(amountCents) + estimatedStripeFeeCents(amountCents);

    // Attach the donor's platform Customer + an ephemeral key so the native
    // PaymentSheet can show saved cards and offer to save this one. Whether the
    // card is retained is the sheet's "save" checkbox (it sets setup_future_usage
    // at confirm time), so we don't force it here.
    const customerId = await getOrCreateStripeCustomer(req.user!.id);
    const ephemeralKey = await stripe.ephemeralKeys.create({ customer: customerId }, { apiVersion: env.stripeApiVersion });

    const intent = await stripe.paymentIntents.create({
      amount: chargedCents,
      currency: campaign.currency.toLowerCase(),
      application_fee_amount: applicationFee,
      transfer_data: { destination: campaign.stripe_account_id },
      customer: customerId,
      ...(receiptEmail ? { receipt_email: receiptEmail } : {}),
      metadata: {
        campaignId: campaign.id,
        charityId: campaign.charity_id,
        donorId: req.user!.id,
        anonymous: String(anonymous),
      },
    });

    const inserted = await query<{ id: string }>(
      `insert into donations
         (campaign_id, donor_id, amount_cents, currency, fee_covered, anonymous, message,
          stripe_payment_intent_id, status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,'pending')
         returning id`,
      [
        campaign.id,
        req.user!.id,
        amountCents,
        campaign.currency,
        feeCovered,
        anonymous,
        message,
        intent.id,
      ]
    );

    res.json({
      clientSecret: intent.client_secret,
      donationId: inserted.rows[0]!.id,
      paymentIntentId: intent.id,
      chargedCents,
      feeCents: coverCents,
      status: intent.status,
      customerId,
      customerEphemeralKeySecret: ephemeralKey.secret,
    });
  })
);

// GET /users/me/donations -> the caller's donation history.
givingRouter.get(
  "/users/me/donations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<{
      id: string;
      amount_cents: number;
      currency: string;
      status: string;
      created_at: Date;
      campaign_title: string;
      charity_name: string;
    }>(
      `select d.id, d.amount_cents, d.currency, d.status, d.created_at,
              c.title as campaign_title, ch.name as charity_name
         from donations d
         join campaigns c on c.id = d.campaign_id
         join charities ch on ch.id = c.charity_id
        where d.donor_id = $1
        order by d.created_at desc
        limit 200`,
      [req.user!.id]
    );
    // The activity screen expects a bare array of camelCased gifts with a
    // whole-currency `amount` (money(..., { cents: true }) formats units).
    res.json(
      r.rows.map((d) => ({
        id: d.id,
        amount: d.amount_cents / 100,
        currency: d.currency,
        status: d.status,
        campaignTitle: d.campaign_title,
        charityName: d.charity_name,
        createdAt: d.created_at,
      }))
    );
  })
);
