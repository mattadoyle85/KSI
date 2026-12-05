/**
 * Debounced cross-entity search (people, charities, campaigns) over GET /search.
 */
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { Author } from "@/features/feed/types";
import type { Campaign } from "@/features/give/types";
import type { Charity } from "@/features/give/useCharities";

export type SearchResults = {
  people: Author[];
  charities: Charity[];
  campaigns: Campaign[];
};

const EMPTY: SearchResults = { people: [], charities: [], campaigns: [] };

export function useSearch(query: string) {
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const [loading, setLoading] = useState(false);
  const q = query.trim();

  useEffect(() => {
    if (!env.hasBackend || q.length === 0) {
      setResults(EMPTY);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await api.get<SearchResults>(`/search?q=${encodeURIComponent(q)}`);
        if (active) setResults(r);
      } catch {
        if (active) setResults(EMPTY);
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [q]);

  const isEmpty = results.people.length === 0 && results.charities.length === 0 && results.campaigns.length === 0;
  return { results, loading, isEmpty, active: q.length > 0 };
}
