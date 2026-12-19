/**
 * Charity data: the approved-charity directory and a single charity with its
 * active campaigns. Backend-backed, with sample fallback when there's none.
 */
import { useEffect, useState } from "react";
import { api, loadErrorOf, type LoadError } from "@/lib/api";
import { env } from "@/lib/env";
import type { Campaign } from "./types";

export type Charity = {
  id: string;
  name: string;
  verified: boolean;
  status?: string;
  country?: string | null;
  mission?: string | null;
  /** Org logo (rounded-square avatar) and page hero image; null until uploaded. */
  logoUrl?: string | null;
  heroUrl?: string | null;
};

type ApiCampaign = {
  id: string;
  title: string;
  charity: { id: string; name: string; verified?: boolean };
  goal: number;
  raised: number;
  donors: number;
  currency: string;
  daysLeft: number | null;
  story: string | null;
};

function normalizeCampaign(c: ApiCampaign): Campaign {
  return {
    id: c.id,
    title: c.title,
    charity: { id: c.charity.id, name: c.charity.name, verified: c.charity.verified },
    goal: c.goal,
    raised: c.raised,
    donors: c.donors,
    currency: c.currency,
    daysLeft: c.daysLeft ?? 0,
    story: c.story ?? "",
  };
}

/** Approved charities, or null when there's no backend (caller uses samples). */
export function useCharities() {
  const [charities, setCharities] = useState<Charity[] | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [loading, setLoading] = useState(env.hasBackend);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) return;
    (async () => {
      try {
        const list = await api.get<Charity[]>("/charities");
        if (active) setCharities(list);
      } catch (e) {
        if (active) {
          setCharities(null);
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

  return { charities, loading, error };
}

/** One charity plus its active campaigns. */
export function useCharity(id: string) {
  const [charity, setCharity] = useState<Charity | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) return;
    (async () => {
      try {
        const [c, all] = await Promise.all([
          api.get<Charity>(`/charities/${id}`),
          api.get<ApiCampaign[]>("/campaigns").catch(() => [] as ApiCampaign[]),
        ]);
        if (!active) return;
        setCharity(c);
        setCampaigns(all.filter((x) => x.charity.id === id).map(normalizeCampaign));
      } catch {
        /* leave null */
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  return { charity, campaigns };
}
