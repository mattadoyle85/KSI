/**
 * Comments for a post. Loads the post (for the pinned caption) and its comments
 * from the backend, and posts new ones; falls back to sample content offline.
 */
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { FeedItem, Author } from "@/features/feed/types";
import { sampleFeed } from "@/features/feed/sampleFeed";
import { COMMENTS, type Comment } from "./sample";

export function useComments(postId: string) {
  const [post, setPost] = useState<FeedItem | undefined>(() => (env.sampleContent ? sampleFeed.find((f) => f.id === postId) : undefined));
  const [comments, setComments] = useState<Comment[]>(env.hasBackend ? [] : COMMENTS[postId] ?? []);
  const [loading, setLoading] = useState(env.hasBackend);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) return;
    (async () => {
      try {
        const [p, list] = await Promise.all([
          api.get<FeedItem>(`/posts/${postId}`).catch(() => undefined),
          api.get<Comment[]>(`/posts/${postId}/comments`),
        ]);
        if (!active) return;
        if (p) setPost(p);
        setComments(list);
      } catch {
        /* keep empty */
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [postId]);

  const send = async (body: string, me: Author): Promise<boolean> => {
    const text = body.trim();
    if (!text) return false;
    if (!env.hasBackend) {
      setComments((cs) => [...cs, { id: `me${Date.now()}`, author: me, text, time: "now" }]);
      return true;
    }
    // optimistic
    const tempId = `tmp${Date.now()}`;
    setComments((cs) => [...cs, { id: tempId, author: me, text, time: "now" }]);
    try {
      const saved = await api.post<Comment>(`/posts/${postId}/comments`, { text });
      setComments((cs) => cs.map((c) => (c.id === tempId ? saved : c)));
      return true;
    } catch {
      setComments((cs) => cs.filter((c) => c.id !== tempId));
      return false;
    }
  };

  return { post, comments, loading, send };
}
