/**
 * Explore grid (Discover → Posts): recent public posts with media, cursor-
 * paginated for endless scroll. Accumulates pages and exposes loadMore/hasMore.
 * Tolerates both the paginated shape ({ items, nextCursor }) and a plain array
 * (e.g. the static demo snapshot), treating the array as a single final page.
 * Returns items = null while loading, on failure, or when there's no backend.
 */
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, loadErrorOf, type LoadError } from "@/lib/api";
import { env } from "@/lib/env";
import type { PostItem } from "@/features/feed/types";

type ExploreResponse = { items: PostItem[]; nextCursor?: string | null };

export function useExplore() {
  const [items, setItems] = useState<PostItem[] | null>(null); // null => nothing loaded
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(env.hasBackend);
  const [error, setError] = useState<LoadError | null>(null);
  const [done, setDone] = useState(false);

  const fetchPage = useCallback(async (cur: string | null) => {
    const path = `/explore${cur ? `?cursor=${encodeURIComponent(cur)}` : ""}`;
    const res = await api.get<PostItem[] | ExploreResponse>(path);
    const pageItems = Array.isArray(res) ? res : res.items;
    const next = Array.isArray(res) ? null : res.nextCursor ?? null;
    return { pageItems, next };
  }, []);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) {
      setDone(true);
      return;
    }
    setLoading(true);
    fetchPage(null)
      .then(({ pageItems, next }) => {
        if (!active) return;
        setItems(pageItems);
        setCursor(next);
        setDone(!next);
      })
      .catch((e) => {
        if (!active) return;
        setDone(true);
        // A server without the explore endpoint simply has nothing to explore.
        if (e instanceof ApiError && e.status === 404) return;
        setError(loadErrorOf(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (loading || done || !cursor) return;
    setLoading(true);
    fetchPage(cursor)
      .then(({ pageItems, next }) => {
        setItems((prev) => [...(prev ?? []), ...pageItems]);
        setCursor(next);
        setDone(!next);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [cursor, loading, done, fetchPage]);

  return { items, loadMore, loading, error, hasMore: !done && !!cursor };
}
