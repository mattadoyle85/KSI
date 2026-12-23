// Stripe webhook. MUST receive the raw request body (mounted with express.raw
// before the JSON parser) so the signature verifies. Handles the events the
// giving + Connect flows depend on.
import type { Request, Response } from "express";
import type Stripe from "stripe";
import { stripe } from "../stripe.js";
import { env } from "../env.js";
import { query, tx } from "../db.js";
import { syncCharityAccount } from "../lib/syncCharityAccount.js";
import { retrieveReadiness } from "../lib/connectAccountV2.js";

// v1 (snapshot) destinations: our own account (payments) and the connected-accounts
// endpoint (v1 account.updated). Each has its own signing secret.
const v1WebhookSecrets = [env.stripeWebhookSecret, env.stripeConnectWebhookSecret].filter(Boolean);

// Return the event if any configured v1 secret verifies it; otherwise throw.
function verifyV1Event(body: Buffer, sig: string): Stripe.Event {
  let lastError: unknown;
  for (const secret of v1WebhookSecrets) {
    try {
      return stripe.webhooks.constructEvent(body, sig, secret);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

// Re-read the v2 account's capability statuses and cache readiness on the charity.
async function syncAccountById(accountId: string): Promise<void> {
  const r = await retrieveReadiness(accountId);
  await syncCharityAccount(accountId, r.chargesEnabled, r.payoutsEnabled);
}

export async function stripeWebhookHandler(req: Request, res: Response) {
  const sig = req.header("stripe-signature");
  if (!sig) return res.status(400).send("missing stripe-signature");
  // req.body is a Buffer thanks to express.raw on this route.
  const body = req.body as Buffer;

  // A v2 (thin-event) destination signs differently from a v1 (snapshot)
  // destination and the same endpoint may back both, so try v1 first and fall
  // back to v2. Only a signature failure is a 400; a handler failure is a 500 so
  // Stripe retries.
  let v1: Stripe.Event | null = null;
  let v2: Stripe.ThinEvent | null = null;
  try {
    v1 = verifyV1Event(body, sig);
  } catch (v1Err) {
    if (!env.stripeConnectV2WebhookSecret) {
      console.error("[webhook] signature verification failed:", v1Err);
      return res.status(400).send("invalid signature");
    }
    try {
      v2 = stripe.parseThinEvent(body, sig, env.stripeConnectV2WebhookSecret);
    } catch (v2Err) {
      console.error("[webhook] signature verification failed (v1 and v2):", v1Err, v2Err);
      return res.status(400).send("invalid signature");
    }
  }

  try {
    if (v1) await handleV1Event(v1);
    else if (v2) await handleV2Event(v2);
  } catch (e) {
    console.error(`[webhook] handler error for ${v1?.type ?? v2?.type}:`, e);
    // 500 tells Stripe to retry later.
    return res.status(500).send("handler error");
  }

  res.json({ received: true });
}

async function handleV1Event(event: Stripe.Event) {
  switch (event.type) {
    case "payment_intent.succeeded":
      await onPaymentSucceeded(event.data.object);
      break;
    case "payment_intent.payment_failed":
      await onPaymentFailed(event.data.object);
      break;
    case "account.updated":
      // v2 accounts also fire v1 account.updated (connected-accounts scope) when
      // their merchant configuration changes. The v1 snapshot's charges_enabled
      // isn't reliable for a v2 account, so re-read the v2 capability statuses.
      await syncAccountById(event.data.object.id);
      break;
    default:
      // Unhandled events are fine — acknowledge so Stripe stops retrying.
      break;
  }
}

// v2 thin events for connected-account changes. The recipient stripe_transfers
// capability (which gates donations) becomes active via a v2-only event with no
// v1 account.updated equivalent, so this path is what makes a charity payable.
async function handleV2Event(event: Stripe.ThinEvent) {
  if (event.type.startsWith("v2.core.account") && event.related_object?.id) {
    await syncAccountById(event.related_object.id);
  }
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
