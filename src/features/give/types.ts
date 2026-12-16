export type Charity = {
  id: string;
  name: string;
  verified?: boolean;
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

/** KSI's share of each gift, in percent. Stripe's card fee is paid out of it.
 *  Wording only: the server charges PLATFORM_FEE_BPS, so change both together. */
export const PLATFORM_FEE_PERCENT = 5;

/** KSI's share of a gift, rounded to the cent the way the server does. */
export function platformFee(amount: number): number {
  return Math.round((Math.round(amount * 100) * PLATFORM_FEE_PERCENT) / 100) / 100;
}

/** Stripe's card fee, added on top when the donor chooses to cover it:
 *  total = (amount + 0.30) / (1 - 0.029). It does not change what the charity gets. */
export function processingFee(amount: number): number {
  if (amount <= 0) return 0;
  const total = (amount + 0.3) / (1 - 0.029);
  return Math.round((total - amount) * 100) / 100;
}
