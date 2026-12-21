export type Charity = {
  id: string;
  name: string;
  verified?: boolean;
  logoUrl?: string | null;
  heroUrl?: string | null;
};

export type Campaign = {
  id: string;
  title: string;
  charity: Charity;
  goal: number;
  raised: number;
  donors: number;
  currency: string;
  daysLeft: number;
  story: string;
};

/** Stripe-style fee when the donor chooses to cover processing (grossed up so
 *  the charity receives the full gift): total = (amount + 0.30) / (1 - 0.029). */
export function processingFee(amount: number): number {
  if (amount <= 0) return 0;
  const total = (amount + 0.3) / (1 - 0.029);
  return Math.round((total - amount) * 100) / 100;
}

/** KSI's platform fee, in whole currency units. KSI keeps 1% (100 bps) — mirrors
 *  the backend PLATFORM_FEE_BPS, so the Give breakdown and the real charge agree. */
export const PLATFORM_FEE_BPS = 100;
export function platformFee(amount: number): number {
  if (amount <= 0) return 0;
  return Math.round(amount * 100 * (PLATFORM_FEE_BPS / 10_000)) / 100;
}

/** The card processor's estimated fee (≈2.9% + 30¢), the same simple estimate the
 *  backend uses for the charge. Shown on the Give/Trust "card processing" line. */
export function cardFee(amount: number): number {
  if (amount <= 0) return 0;
  return (Math.round(amount * 100 * 0.029) + 30) / 100;
}
