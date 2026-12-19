/**
 * Platform stats for the About screen's "KSI so far" grid. Reads real aggregate
 * counts from GET /stats. Degrades gracefully: on a no-backend demo build it
 * shows representative sample totals so the screen looks alive; against a real
 * backend it shows live numbers, and if the endpoint isn't reachable yet it
 * returns null (the screen then renders dashes rather than fake figures).
 */
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";

export type PlatformStats = {
  raisedCents: number;
  currency: string;
  gifts: number;
  donors: number;
  verifiedOrganisations: number;
  countries: number;
  campaigns: number;
  liveBroadcasts: number;
  liveNow: number;
  postsShared: number;
};

// Shown only on the sample/demo build (no real backend), so no one mistakes
// these for live totals someone could give against.
const SAMPLE: PlatformStats = {
  raisedCents: 184_000_00,
  currency: "USD",
  gifts: 2_140,
  donors: 1_280,
  verifiedOrganisations: 46,
  countries: 19,
  campaigns: 73,
  liveBroadcasts: 312,
  liveNow: 2,
  postsShared: 1_940,
};

export function useStats() {
  const [stats, setStats] = useState<PlatformStats | null>(env.sampleContent ? SAMPLE : null);
  const [loading, setLoading] = useState(!env.sampleContent);

  useEffect(() => {
    if (env.sampleContent) return; // demo build: keep the sample totals
    let alive = true;
    api
      .get<PlatformStats>("/stats")
      .then((s) => {
        if (alive) setStats(s);
      })
      .catch(() => {
        // Backend without /stats yet (e.g. before this change deploys): leave
        // stats null so the grid shows dashes, never invented numbers.
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { stats, loading };
}
