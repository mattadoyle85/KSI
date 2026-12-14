/**
 * Payments context provider — native (iOS/Android): mounts Stripe's provider so
 * the PaymentSheet works. Skipped when no publishable key is configured (demo
 * build), where the give flow never issues a charge anyway.
 */
import type { ReactNode } from "react";
import { StripeProvider } from "@stripe/stripe-react-native";
import { env } from "@/lib/env";

export function PaymentsProvider({ children }: { children: ReactNode }) {
  if (!env.stripePublishableKey) return <>{children}</>;
  // StripeProvider types `children` as ReactElement, so wrap in a fragment.
  return (
    <StripeProvider publishableKey={env.stripePublishableKey}>
      <>{children}</>
    </StripeProvider>
  );
}
