/**
 * Profile data hook. Reads a user's profile + posts from the backend when one
 * is configured and handles following. Only a no-backend build uses sample
 * content; a live build has a null profile until (unless) the real one loads.
 */
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { Profile, GridPost } from "./sample";
import { sampleProfile } from "./sample";

type ApiProfile = {
  id: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  bio: string | null;
  posts: number;
  followers: number;
  following: number;
  isFollowing: boolean;
  verified: boolean;
};

type ApiPost = { id: string; imageUrl: string | null; videoUrl?: string | null; mediaType?: "image" | "video" };

export function useProfile(profileId: string, isOwn: boolean) {
  const [profile, setProfile] = useState<Profile | null>(() => (env.sampleContent ? sampleProfile(profileId, isOwn) : null));
  const [loading, setLoading] = useState(env.hasBackend);
  const [following, setFollowing] = useState(false);
  const [live, setLive] = useState(false);

  // Refetch when the screen regains focus so edits (and new posts) show on return.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!env.hasBackend) return;
      (async () => {
        try {
          const [p, posts] = await Promise.all([
            api.get<ApiProfile>(`/users/${profileId}/profile`),
            api.get<ApiPost[]>(`/users/${profileId}/posts`).catch(() => [] as ApiPost[]),
          ]);
          if (!active) return;
          const grid: GridPost[] = posts.map((post) => ({
            id: post.id,
            kind: post.mediaType === "video" ? "video" : "image",
            imageUrl: post.imageUrl ?? undefined,
            videoUrl: post.videoUrl ?? undefined,
          }));
          setProfile({
            id: p.id,
            name: p.name,
            handle: p.handle,
            avatarUrl: p.avatarUrl ?? undefined,
            bio: p.bio ?? undefined,
            verified: p.verified,
            posts: p.posts,
            followers: p.followers,
            following: p.following,
            grid,
          });
          setFollowing(p.isFollowing);
          setLive(true);
        } catch {
          // keep whatever is showing (the sample, in a no-backend build)
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [profileId])
  );

  const toggleFollow = useCallback(async () => {
    const bumpFollowers = (by: number) =>
      setProfile((prev) => prev && { ...prev, followers: Math.max(0, prev.followers + by) });
    const next = !following;
    setFollowing(next); // optimistic
    bumpFollowers(next ? 1 : -1);
    if (live) {
      try {
        const r = await api.post<{ following: boolean; followers: number }>(`/users/${profileId}/follow`);
        setFollowing(r.following);
        setProfile((prev) => prev && { ...prev, followers: r.followers });
      } catch {
        // revert on failure
        setFollowing(!next);
        bumpFollowers(next ? -1 : 1);
      }
    }
  }, [following, live, profileId]);

  return { profile, loading, following, toggleFollow };
}
