/**
 * Clips (short-form video posts) from the backend. Empty when there's no
 * backend — the Clips tab shows its empty state rather than fake content.
 */
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { PostItem } from "./types";

export function useClips() {
  const [clips, setClips] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(env.hasBackend);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const list = await api.get<PostItem[]>("/clips");
        if (active) setClips(list);
      } catch {
        /* keep empty */
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return { clips, loading };
}
