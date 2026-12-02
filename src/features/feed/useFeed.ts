/**
 * Home-feed data hook. Tries the real API; if there's no backend yet (or the
 * request fails) it falls back to sample data so the screen is always usable
 * during development. `usingSampleData` lets the UI show a small notice.
 */
import { useCallback, useEffect, useState } from "react";
import { api, endpoints } from "@/lib/api";
import type { FeedItem, Story } from "./types";
import { sampleFeed, sampleStories } from "./sampleFeed";

type FeedResponse = { items: FeedItem[]; nextCursor?: string | null };

type State = {
  items: FeedItem[];
  stories: Story[];
  loading: boolean;
  refreshing: boolean;
  usingSampleData: boolean;
  nextCursor: string | null;
  loadingMore: boolean;
};

const initial: State = {
  items: [],
  stories: [],
  loading: true,
  refreshing: false,
  usingSampleData: false,
  nextCursor: null,
  loadingMore: false,
};

export function useFeed() {
  const [state, setState] = useState<State>(initial);

  const load = useCallback(async (mode: "initial" | "refresh") => {
    setState((s) => ({
      ...s,
      loading: mode === "initial" ? true : s.loading,
      refreshing: mode === "refresh",
    }));
    try {
      const [feed, stories] = await Promise.all([
        api.get<FeedResponse>(endpoints.feed.home()),
        api.get<Story[]>(endpoints.feed.stories),
      ]);
      setState({
        items: feed.items,
        stories,
        loading: false,
        refreshing: false,
        usingSampleData: false,
        nextCursor: feed.nextCursor ?? null,
        loadingMore: false,
      });
    } catch {
      // No backend yet — show sample data so the screen is demonstrable.
      setState({
        items: sampleFeed,
        stories: sampleStories,
        loading: false,
        refreshing: false,
        usingSampleData: true,
        nextCursor: null,
        loadingMore: false,
      });
    }
  }, []);

  const loadMore = useCallback(async () => {
    setState((s) => {
      if (s.usingSampleData || !s.nextCursor || s.loadingMore) return s;
      return { ...s, loadingMore: true };
    });
    const cursor = state.nextCursor;
    if (!cursor || state.usingSampleData) return;
    try {
      const feed = await api.get<FeedResponse>(endpoints.feed.home(cursor));
      setState((s) => ({
        ...s,
        items: [...s.items, ...feed.items],
        nextCursor: feed.nextCursor ?? null,
        loadingMore: false,
      }));
    } catch {
      setState((s) => ({ ...s, loadingMore: false }));
    }
  }, [state.nextCursor, state.usingSampleData]);

  useEffect(() => {
    load("initial");
  }, [load]);

  return {
    ...state,
    refresh: () => load("refresh"),
    loadMore,
  };
}
