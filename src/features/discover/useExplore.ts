/**
 * Explore grid (Discover → Posts): recent public posts with media from the
 * backend. Empty when there's no backend (caller shows its sample tiles).
 */
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { PostItem } from "@/features/feed/types";

export function useExplore() {
  const [posts, setPosts] = useState<PostItem[] | null>(null);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) return;
    (async () => {
      try {
        const list = await api.get<PostItem[]>("/explore");
        if (active) setPosts(list);
      } catch {
        if (active) setPosts(null);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return posts; // null => caller uses sample tiles
}
