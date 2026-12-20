/**
 * User search for the create-post people-picker. Debounces the query (~250ms),
 * only fires at >= 2 characters, and calls the authenticated
 * `GET /users/search?q=` endpoint. Gated on `env.hasBackend` — offline (no
 * backend) returns no results rather than erroring, so the composer still works
 * on the sample/guest build.
 */
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";

/** A person returned by the search endpoint. */
export type SearchUser = {
  id: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  verified?: boolean;
};

const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;

export function useUserSearch(query: string) {
  const [results, setResults] = useState<SearchUser[]>([]);
  const [loading, setLoading] = useState(false);
  // Monotonic request id so a slow earlier response can't overwrite a newer one.
  const reqId = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (!env.hasBackend || q.length < MIN_CHARS) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      try {
        const data = await api.get<SearchUser[]>(
          `/users/search?q=${encodeURIComponent(q)}&limit=8`,
        );
        if (id === reqId.current) setResults(Array.isArray(data) ? data : []);
      } catch {
        if (id === reqId.current) setResults([]);
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  return { results, loading };
}
