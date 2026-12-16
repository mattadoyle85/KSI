/**
 * Donation payment confirmation — default (web) implementation.
 *
 * `@stripe/stripe-react-native` is a native module with no web build, so it must
 * never be imported into the web bundle. Metro resolves `payments.native.ts` on
 * iOS/Android and this file everywhere else; TypeScript resolves this file for
 * types. On web the give flow runs demo data (no backend client secret), so
 * these are never actually reached — they fail closed if they ever are.
 */
export type ConfirmResult = "succeeded" | "canceled" | "failed";

export type PaymentCustomer = { customerId?: string; customerEphemeralKeySecret?: string };

export async function confirmDonation(_clientSecret: string, _ctx?: PaymentCustomer): Promise<ConfirmResult> {
  // No native Stripe on this platform. Web real-backend payments would need a
  // Stripe.js integration; until then, fail closed rather than pretend success.
  return "failed";
}

export async function presentSetupSheet(
  _p: { setupIntentClientSecret: string } & PaymentCustomer
): Promise<ConfirmResult> {
  return "failed";
}
