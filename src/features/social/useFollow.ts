/**
 * Reusable follow/unfollow for a user id. Optimistic, backed by
 * POST /users/{uid}/follow; a no-op toggle offline.
 */
import { useState, useCallback } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";

export function useFollow(uid: string, initial = false) {
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);

  const toggle = useCallback(async () => {
    if (busy || !uid) return;
    const next = !following;
    setFollowing(next); // optimistic
    if (!env.hasBackend) return;
    setBusy(true);
    try {
      const r = await api.post<{ following: boolean }>(`/users/${uid}/follow`);
      setFollowing(r.following);
    } catch {
      setFollowing(!next); // revert
    } finally {
      setBusy(false);
    }
  }, [busy, following, uid]);

  return { following, toggle };
}
