/**
 * Clips (short-form video posts) from the backend. Empty when there's no
 * backend — the Clips tab shows its empty state rather than fake content.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { onPostPublished } from "@/features/create/uploadQueue";
import type { PostItem } from "./types";

export function useClips() {
  const [clips, setClips] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(env.hasBackend);

  const load = useCallback(async () => {
    if (!env.hasBackend) {
      setLoading(false);
      return;
    }
    try {
      const list = await api.get<PostItem[]>("/clips");
      setClips(list);
    } catch {
      /* keep empty */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // A reel just finished uploading in the background — pull it into the tab.
  useEffect(() => onPostPublished((kind) => { if (kind === "reel") load(); }), [load]);

  return { clips, loading };
}
