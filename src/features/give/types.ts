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

/** Stripe-style fee when the donor chooses to cover processing (grossed up so
 *  the charity receives the full gift): total = (amount + 0.30) / (1 - 0.029). */
export function processingFee(amount: number): number {
  if (amount <= 0) return 0;
  const total = (amount + 0.3) / (1 - 0.029);
  return Math.round((total - amount) * 100) / 100;
}
