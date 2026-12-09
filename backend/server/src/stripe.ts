// Stripe client + the small bits of money math the platform needs.
import Stripe from "stripe";
import { env } from "./env.js";

// Pin to the SDK's bundled API version (no explicit apiVersion) so types match.
export const stripe = new Stripe(env.stripeSecretKey);

/**
 * Platform fee KSI keeps on a donation, in minor units. The rest is routed to
 * the charity's connected account via transfer_data.destination.
 */
export function platformFeeCents(amountCents: number): number {
  return Math.round((amountCents * env.platformFeeBps) / 10_000);
}

/**
 * Stripe's standard card fee (~2.9% + 30c) so the UI can offer "cover fees".
 * Approximate — the real charge is whatever Stripe reports on the event.
 */
export function estimatedStripeFeeCents(amountCents: number): number {
  return Math.round(amountCents * 0.029) + 30;
}
