/**
 * Donation payment confirmation — native (iOS/Android) implementation.
 *
 * Presents Stripe's prebuilt PaymentSheet for a PaymentIntent the backend
 * created. The sheet handles card entry, 3-D Secure, and (once configured)
 * Apple/Google Pay. On success the Stripe webhook finalizes the donation and
 * credits the ledger server-side; the client just confirms the charge.
 *
 * When a customer id + ephemeral key are supplied, the sheet also shows the
 * donor's saved cards and offers to save the one they enter.
 *
 * Requires <PaymentsProvider> (StripeProvider) mounted above the tree so the
 * native SDK is initialized with the publishable key.
 */
import { initPaymentSheet, presentPaymentSheet } from "@stripe/stripe-react-native";

export type ConfirmResult = "succeeded" | "canceled" | "failed";

/** Customer context so the sheet can show saved cards + offer to save a new one. */
export type PaymentCustomer = { customerId?: string; customerEphemeralKeySecret?: string };

function customerParams(ctx?: PaymentCustomer) {
  return ctx?.customerId && ctx.customerEphemeralKeySecret
    ? { customerId: ctx.customerId, customerEphemeralKeySecret: ctx.customerEphemeralKeySecret }
    : {};
}

export async function confirmDonation(clientSecret: string, ctx?: PaymentCustomer): Promise<ConfirmResult> {
  const { error: initError } = await initPaymentSheet({
    merchantDisplayName: "Kingdom Seed International",
    paymentIntentClientSecret: clientSecret,
    allowsDelayedPaymentMethods: false,
    ...customerParams(ctx),
  });
  if (initError) return "failed";

  const { error: payError } = await presentPaymentSheet();
  if (payError) {
    // The user dismissing the sheet is a cancel, not a failure.
    return String(payError.code) === "Canceled" ? "canceled" : "failed";
  }
  return "succeeded";
}

/**
 * Add a card from Settings via a SetupIntent (no donation). Opens the
 * PaymentSheet in setup mode; the saved card is attached to the donor's
 * Customer and shows up on the next donation.
 */
export async function presentSetupSheet(
  p: { setupIntentClientSecret: string } & PaymentCustomer
): Promise<ConfirmResult> {
  const { error: initError } = await initPaymentSheet({
    merchantDisplayName: "Kingdom Seed International",
    setupIntentClientSecret: p.setupIntentClientSecret,
    allowsDelayedPaymentMethods: false,
    ...customerParams(p),
  });
  if (initError) return "failed";

  const { error } = await presentPaymentSheet();
  if (error) return String(error.code) === "Canceled" ? "canceled" : "failed";
  return "succeeded";
}
