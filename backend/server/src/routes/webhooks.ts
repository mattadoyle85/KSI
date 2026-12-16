// Stripe webhook. MUST receive the raw request body (mounted with express.raw
// before the JSON parser) so the signature verifies. Handles the events the
// giving + Connect flows depend on.
import type { Request, Response } from "express";
import type Stripe from "stripe";
import { stripe } from "../stripe.js";
import { env } from "../env.js";
import { query, tx } from "../db.js";
import { syncCharityAccount } from "../lib/syncCharityAccount.js";

// Two Stripe endpoints post to this route, each with its own signing secret: one
// for our own account (payments) and one for connected accounts (account.updated).
const webhookSecrets = [env.stripeWebhookSecret, env.stripeConnectWebhookSecret].filter(Boolean);

// Return the event if any configured secret verifies it; otherwise throw.
function verifyEvent(body: Buffer, sig: string): Stripe.Event {
  let lastError: unknown;
  for (const secret of webhookSecrets) {
    try {
      return stripe.webhooks.constructEvent(body, sig, secret);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

export async function stripeWebhookHandler(req: Request, res: Response) {
  const sig = req.header("stripe-signature");
  if (!sig) return res.status(400).send("missing stripe-signature");

  let event: Stripe.Event;
  try {
    // req.body is a Buffer thanks to express.raw on this route.
    event = verifyEvent(req.body as Buffer, sig);
  } catch (e) {
    console.error("[webhook] signature verification failed:", e);
    return res.status(400).send("invalid signature");
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded":
        await onPaymentSucceeded(event.data.object);
        break;
      case "payment_intent.payment_failed":
        await onPaymentFailed(event.data.object);
        break;
      case "account.updated":
        await syncCharityAccount(event.data.object);
        break;
      default:
        // Unhandled events are fine — acknowledge so Stripe stops retrying.
        break;
    }
  } catch (e) {
    console.error(`[webhook] handler error for ${event.type}:`, e);
    // 500 tells Stripe to retry later.
    return res.status(500).send("handler error");
  }

  res.json({ received: true });
}

// Mark the donation paid, credit the campaign + charity ledger — all atomically,
// and idempotently (only if still pending) so retried events don't double-count.
async function onPaymentSucceeded(pi: Stripe.PaymentIntent) {
  await tx(async (client) => {
    const upd = await client.query(
      `update donations set status = 'succeeded'
         where stripe_payment_intent_id = $1 and status <> 'succeeded'
         returning id, campaign_id, amount_cents, currency`,
      [pi.id]
    );
    if (!upd.rowCount) return; // already processed or unknown
    const d = upd.rows[0]!;
    await client.query(`update campaigns set raised_cents = raised_cents + $1 where id = $2`, [
      d.amount_cents,
      d.campaign_id,
    ]);
    await client.query(
      `insert into ledger_entries (charity_id, amount_cents, currency, reason)
         select charity_id, $1, $2, 'donation' from campaigns where id = $3`,
      [d.amount_cents, d.currency, d.campaign_id]
    );
  });
}

async function onPaymentFailed(pi: Stripe.PaymentIntent) {
  await query(
    `update donations set status = 'failed'
       where stripe_payment_intent_id = $1 and status = 'pending'`,
    [pi.id]
  );
}
