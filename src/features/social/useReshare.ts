/**
 * Reusable repost/un-repost (reshare) for a post id. Optimistic, backed by
 * POST /posts/{id}/reshare; a no-op toggle offline. We only track the on/off
 * flag — the backend's reshareCount is ignored (no count shown in the UI).
 */
import { useState, useCallback } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";

export function useReshare(postId: string, initial = false) {
  const [reshared, setReshared] = useState(initial);
  const [busy, setBusy] = useState(false);

  const toggle = useCallback(async () => {
    if (busy || !postId) return;
    const next = !reshared;
    setReshared(next); // optimistic
    if (!env.hasBackend) return;
    setBusy(true);
    try {
      const r = await api.post<{ reshared: boolean; reshareCount: number }>(`/posts/${postId}/reshare`);
      setReshared(r.reshared);
    } catch {
      setReshared(!next); // revert
    } finally {
      setBusy(false);
    }
  }, [busy, reshared, postId]);

  return { reshared, toggle };
}
