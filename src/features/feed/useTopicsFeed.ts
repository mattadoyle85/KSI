/**
 * Home "Topics" feed — posts from authors who share at least one of the viewer's
 * chosen topics (GET /feed/topics; the viewer's topics are their `interests`,
 * set in Settings → Your topics). Lazy: only fetches once the Topics tab is
 * first activated. `needsTopics` is true when the viewer hasn't picked any yet,
 * so Home can prompt them to choose. Falls back to sample posts on a no-backend
 * demo build.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { api, loadErrorOf, type LoadError } from "@/lib/api";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";
import type { FeedItem } from "./types";
import { sampleFeed } from "./sampleFeed";

type FeedResponse = { items: FeedItem[]; nextCursor?: string | null };

type State = {
  items: FeedItem[];
  loading: boolean;
  refreshing: boolean;
  error: LoadError | null;
  nextCursor: string | null;
  loadingMore: boolean;
};

const initial: State = { items: [], loading: true, refreshing: false, error: null, nextCursor: null, loadingMore: false };

export function useTopicsFeed(active: boolean) {
  const { user } = useAuth();
  const topicCount = user?.interests?.length ?? 0;
  const needsTopics = topicCount < 1;
  const [state, setState] = useState<State>(initial);
  const started = useRef(false);

  const load = useCallback(
    async (mode: "initial" | "refresh") => {
      setState((s) => ({ ...s, loading: mode === "initial" ? true : s.loading, refreshing: mode === "refresh" }));
      try {
        const feed = await api.get<FeedResponse>("/feed/topics");
        setState({ items: feed.items, loading: false, refreshing: false, error: null, nextCursor: feed.nextCursor ?? null, loadingMore: false });
      } catch (e) {
        if (!env.sampleContent) {
          setState((s) => ({ ...s, loading: false, refreshing: false, error: loadErrorOf(e) }));
          return;
        }
        setState({ items: sampleFeed, loading: false, refreshing: false, error: null, nextCursor: null, loadingMore: false });
      }
    },
    []
  );

  const loadMore = useCallback(async () => {
    const cursor = state.nextCursor;
    if (!cursor || state.loadingMore) return;
    setState((s) => ({ ...s, loadingMore: true }));
    try {
      const feed = await api.get<FeedResponse>(`/feed/topics?cursor=${encodeURIComponent(cursor)}`);
      setState((s) => ({ ...s, items: [...s.items, ...feed.items], nextCursor: feed.nextCursor ?? null, loadingMore: false }));
    } catch {
      setState((s) => ({ ...s, loadingMore: false }));
    }
  }, [state.nextCursor, state.loadingMore]);

  // Lazy first load the first time the tab becomes active (and the viewer has
  // topics). When the viewer has no topics yet, don't fetch — just drop the
  // loading state so Home can show the "choose your topics" prompt.
  useEffect(() => {
    if (!active) return;
    if (needsTopics) {
      setState((s) => (s.loading ? { ...s, loading: false } : s));
      return;
    }
    if (!started.current) {
      started.current = true;
      load("initial");
    }
  }, [active, needsTopics, load]);

  useEffect(() => {
    if (active && started.current && !needsTopics) load("refresh");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicCount]);

  return { ...state, needsTopics, refresh: () => load("refresh"), loadMore };
}
