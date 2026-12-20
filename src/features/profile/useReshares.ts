/**
 * Posts a user has reshared (Profile → Reshares tab). Mirrors useSaved: refetches
 * on focus so a repost made elsewhere shows up on return. Offline / no-backend
 * returns an empty grid. Each item's id is the ORIGINAL post (tap opens /p/{id}).
 */
import { useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { GridPost } from "./sample";

type ApiItem = { id: string; imageUrl: string | null; videoUrl: string | null; mediaType: "image" | "video" };

export function useReshares(profileId: string) {
  const [posts, setPosts] = useState<GridPost[]>([]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!env.hasBackend) return;
      api
        .get<ApiItem[]>(`/users/${profileId}/reshares`)
        .then((list) => {
          if (!active) return;
          setPosts(
            list.map((item) => ({
              id: item.id,
              kind: item.mediaType === "video" ? "video" : "image",
              imageUrl: item.imageUrl ?? undefined,
              videoUrl: item.videoUrl ?? undefined,
            }))
          );
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [profileId])
  );

  return posts;
}
