/**
 * Blocked accounts (Settings → Privacy → Blocked accounts). Lists the people
 * the signed-in user has blocked (GET /users/me/blocks) and unblocks them
 * (DELETE /users/:id/block, the existing endpoint). Unblock is optimistic.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";

export type BlockedUser = {
  id: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  verified?: boolean;
};

export function useBlockedAccounts() {
  const [list, setList] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!env.apiConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api
      .get<BlockedUser[]>("/users/me/blocks")
      .then((r) => setList(Array.isArray(r) ? r : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unblock = async (id: string) => {
    setList((l) => l.filter((u) => u.id !== id)); // optimistic
    try {
      await api.del(`/users/${id}/block`);
    } catch {
      load(); // restore from server on failure
    }
  };

  return { list, loading, unblock, reload: load };
}
