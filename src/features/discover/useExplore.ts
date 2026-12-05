/**
 * Explore grid (Discover → Posts): recent public posts with media, cursor-
 * paginated for endless scroll. Accumulates pages and exposes loadMore/hasMore.
 * Tolerates both the paginated shape ({ items, nextCursor }) and a plain array
 * (e.g. the static demo snapshot), treating the array as a single final page.
 * Returns items = null when there's no backend, so the caller shows sample tiles.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { PostItem } from "@/features/feed/types";

type ExploreResponse = { items: PostItem[]; nextCursor?: string | null };

export function useExplore() {
  const [items, setItems] = useState<PostItem[] | null>(null); // null => caller uses sample tiles
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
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
      .catch(() => {
        if (active) setDone(true);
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

  return { items, loadMore, loading, hasMore: !done && !!cursor };
}
