/**
 * Payments context provider — default (web) implementation: a passthrough.
 * The native variant (`PaymentsProvider.native.tsx`) mounts Stripe's provider.
 */
import type { ReactNode } from "react";

export function PaymentsProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
