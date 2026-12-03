import type { Campaign } from "./types";

/**
 * Dummy campaign content (mirrors the real app's "Supporting our base mission
 * in Uganda" layout). Any id resolves to a populated sample for now.
 */
const BASE: Omit<Campaign, "id"> = {
  title: "Supporting our base mission in Uganda",
  charity: {
    id: "cc",
    name: "Centrum Chrześcijańskie Wiara, Gniezno Poland",
    verified: true,
  },
  goal: 5000,
  raised: 1840,
  donors: 37,
  currency: "USD",
  daysLeft: 88,
  story:
    "The money serves the local school and orphanage in our base in Uganda. " +
    "Our team lives there year-round and oversees every shilling that comes in — " +
    "feeding children, paying teachers, and keeping the wells running through the " +
    "dry season. When you give, you're standing with families who are building " +
    "something that will outlast all of us.",
};

const EXTRA: Record<string, Partial<Campaign>> = {
  "camp-77": {
    title: "Clean water for Turkana",
    charity: { id: "lw", name: "Living Wells", verified: true },
    goal: 25000,
    raised: 18650,
    donors: 412,
    daysLeft: 23,
    story:
      "Three new boreholes will bring safe water to over 4,000 people in " +
      "Turkana County. We're 74% of the way there — every gift drills a little " +
      "deeper.",
  },
};

export function sampleCampaign(id: string): Campaign {
  return { id, ...BASE, ...(EXTRA[id] ?? {}) };
}

export const PRESET_AMOUNTS = [5, 10, 25, 50, 100] as const;
