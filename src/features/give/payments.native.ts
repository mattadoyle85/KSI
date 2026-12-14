/**
 * Donation payment confirmation — native (iOS/Android) implementation.
 *
 * Presents Stripe's prebuilt PaymentSheet for a PaymentIntent the backend
 * created. The sheet handles card entry, 3-D Secure, and (once configured)
 * Apple/Google Pay. On success the Stripe webhook finalizes the donation and
 * credits the ledger server-side; the client just confirms the charge.
 *
 * Requires <PaymentsProvider> (StripeProvider) mounted above the tree so the
 * native SDK is initialized with the publishable key.
 */
import { initPaymentSheet, presentPaymentSheet } from "@stripe/stripe-react-native";

export type ConfirmResult = "succeeded" | "canceled" | "failed";

export async function confirmDonation(clientSecret: string): Promise<ConfirmResult> {
  const { error: initError } = await initPaymentSheet({
    merchantDisplayName: "Kingdom Seed International",
    paymentIntentClientSecret: clientSecret,
    allowsDelayedPaymentMethods: false,
  });
  if (initError) return "failed";

  const { error: payError } = await presentPaymentSheet();
  if (payError) {
    // The user dismissing the sheet is a cancel, not a failure.
    return String(payError.code) === "Canceled" ? "canceled" : "failed";
  }
  return "succeeded";
}
