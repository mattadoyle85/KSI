// Saved payment methods (cards) a donor can reuse at donate time. Cards live on
// the donor's platform Stripe Customer (see customers.ts). The native
// PaymentSheet needs an ephemeral key to read/write that Customer; a SetupIntent
// lets a donor add a card from Settings without making a donation.
import { Router } from "express";
import type Stripe from "stripe";
import { stripe } from "../stripe.js";
import { env } from "../env.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { getOrCreateStripeCustomer } from "../customers.js";

export const paymentsRouter = Router();

// The node SDK types apiVersion as a fixed literal; env makes it configurable.
const EPHEMERAL_KEY_OPTS = { apiVersion: env.stripeApiVersion } as Stripe.RequestOptions;

/** Trim a Stripe PaymentMethod to just what the card list UI needs. */
function cardView(pm: Stripe.PaymentMethod) {
  const c = pm.card;
  return {
    id: pm.id,
    brand: c?.brand ?? "card",
    last4: c?.last4 ?? "",
    expMonth: c?.exp_month ?? null,
    expYear: c?.exp_year ?? null,
  };
}

function customerId(c: string | Stripe.Customer | Stripe.DeletedCustomer | null): string | null {
  return typeof c === "string" ? c : (c?.id ?? null);
}

// GET /users/me/payment-methods — the donor's saved cards.
paymentsRouter.get(
  "/users/me/payment-methods",
  requireAuth,
  asyncHandler(async (req, res) => {
    const customer = await getOrCreateStripeCustomer(req.user!.id);
    const list = await stripe.paymentMethods.list({ customer, type: "card", limit: 20 });
    res.json(list.data.map(cardView));
  })
);

// POST /users/me/payment-setup — start adding a card from Settings. Returns the
// bits the native PaymentSheet needs in setup mode.
paymentsRouter.post(
  "/users/me/payment-setup",
  requireAuth,
  asyncHandler(async (req, res) => {
    const customer = await getOrCreateStripeCustomer(req.user!.id);
    const ephemeralKey = await stripe.ephemeralKeys.create({ customer }, EPHEMERAL_KEY_OPTS);
    const setupIntent = await stripe.setupIntents.create({
      customer,
      usage: "off_session",
      payment_method_types: ["card"],
    });
    res.json({
      customerId: customer,
      ephemeralKeySecret: ephemeralKey.secret,
      setupIntentClientSecret: setupIntent.client_secret,
    });
  })
);

// DELETE /users/me/payment-methods/:id — remove a saved card (only the donor's).
paymentsRouter.delete(
  "/users/me/payment-methods/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const customer = await getOrCreateStripeCustomer(req.user!.id);
    const pm = await stripe.paymentMethods.retrieve(req.params.id);
    if (customerId(pm.customer) !== customer) throw new HttpError(404, "payment method not found");
    await stripe.paymentMethods.detach(req.params.id);
    res.json({ ok: true });
  })
);
