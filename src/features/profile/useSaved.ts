/**
 * The signed-in user's bookmarked posts (Profile → Saved tab). Refetches on
 * focus so a post saved elsewhere shows up on return.
 */
import { useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { PostItem } from "@/features/feed/types";

export function useSaved(enabled: boolean) {
  const [posts, setPosts] = useState<PostItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!env.hasBackend || !enabled) return;
      api
        .get<PostItem[]>("/me/saved")
        .then((list) => {
          if (active) setPosts(list);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [enabled])
  );

  return posts;
}
