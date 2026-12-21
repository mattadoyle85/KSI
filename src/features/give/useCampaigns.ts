/**
 * Campaign data hooks. When a backend is configured (EXPO_PUBLIC_API_URL) these
 * read live campaigns + post real donations; otherwise they fall back to the
 * bundled sample content so the UI still renders in a no-backend build.
 */
import { useEffect, useState } from "react";
import { api, endpoints, loadErrorOf, type LoadError } from "@/lib/api";
import { env } from "@/lib/env";
import type { Campaign } from "./types";
import { sampleCampaign } from "./sampleCampaigns";

type ApiCampaign = {
  id: string;
  title: string;
  charity: { id: string; name: string; verified?: boolean; logoUrl?: string | null; heroUrl?: string | null };
  goal: number;
  raised: number;
  donors: number;
  currency: string;
  daysLeft: number | null;
  story: string | null;
  category?: string | null;
};

function normalize(c: ApiCampaign): Campaign {
  return {
    id: c.id,
    title: c.title,
    charity: { id: c.charity.id, name: c.charity.name, verified: c.charity.verified, logoUrl: c.charity.logoUrl, heroUrl: c.charity.heroUrl },
    goal: c.goal,
    raised: c.raised,
    donors: c.donors,
    currency: c.currency,
    daysLeft: c.daysLeft ?? 0,
    story: c.story ?? "",
  };
}

/**
 * Resolve one campaign by id. `live` is true only when the record came from the
 * backend (so callers know a real donation can be posted). An unknown id gives
 * null in a live build, and sample content in a no-backend build.
 */
export function useCampaign(id: string) {
  const [campaign, setCampaign] = useState<Campaign | null>(() => (env.sampleContent ? sampleCampaign(id) : null));
  const [loading, setLoading] = useState<boolean>(env.hasBackend);
  const [live, setLive] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLive(false);
    if (!env.sampleContent) setCampaign(null); // never show the previous id's campaign
    (async () => {
      try {
        const c = await api.get<ApiCampaign>(endpoints.campaigns.byId(id));
        if (active) {
          setCampaign(normalize(c));
          setLive(true);
        }
      } catch {
        // unknown id: stays null (live) or on the sample (no backend)
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  return { campaign, loading, live };
}

/** Active campaigns, or null when there are none to show yet (loading, failed, or no backend). */
export function useCampaigns() {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [loading, setLoading] = useState(env.hasBackend);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) return;
    (async () => {
      try {
        const list = await api.get<ApiCampaign[]>("/campaigns");
        if (active) setCampaigns(list.map(normalize));
      } catch (e) {
        if (active) {
          setCampaigns(null);
          setError(loadErrorOf(e));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return { campaigns, loading, error };
}

/** Just the list, for callers that don't tell loading from failed. */
export function useCampaignList() {
  return useCampaigns().campaigns;
}

export type DonateResult = {
  status: string;
  /** Real backend: the Stripe PaymentIntent client secret to confirm on-device. */
  clientSecret?: string;
  paymentIntentId?: string;
  donationId?: string;
  chargedCents?: number;
  feeCents?: number;
  /** Real backend: donor's Stripe Customer + ephemeral key, so the PaymentSheet
   * can show saved cards and offer to save this one. */
  customerId?: string;
  customerEphemeralKeySecret?: string;
  /** Demo/static build echoes this so the give flow completes offline. */
  donation?: { id: string; amount: number; status: string };
};

export function donate(
  campaignId: string,
  body: { amountCents: number; coverFees: boolean; anonymous: boolean; message?: string; streamId?: string; receiptEmail?: string }
): Promise<DonateResult> {
  // The backend field is `feeCovered`; keep `coverFees` at the call sites.
  const { coverFees, ...rest } = body;
  return api.post<DonateResult>(`/campaigns/${campaignId}/donate`, { ...rest, feeCovered: coverFees });
}
