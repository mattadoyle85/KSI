/**
 * Unread-notification count for the header bell badge. Refetches when the home
 * screen regains focus (e.g. after visiting Activity and marking all read).
 */
import { useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { api } from "@/lib/api";
import { env } from "@/lib/env";

export function useUnreadCount() {
  const [count, setCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!env.hasBackend) return;
      api
        .get<{ count: number }>("/notifications/unread-count")
        .then((r) => {
          if (active) setCount(r.count);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [])
  );

  return count;
}
