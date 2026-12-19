/**
 * Home-feed data hook. Reads the real API. A build with no backend falls back to
 * sample data so the screen is usable during development; a live build reports
 * `error` instead and never shows sample posts.
 */
import { useCallback, useEffect, useState } from "react";
import { api, endpoints, loadErrorOf, type LoadError } from "@/lib/api";
import { env } from "@/lib/env";
import { onPostPublished } from "@/features/create/uploadQueue";
import type { FeedItem, Story } from "./types";
import { sampleFeed, sampleStories } from "./sampleFeed";

type FeedResponse = { items: FeedItem[]; nextCursor?: string | null };

type State = {
  items: FeedItem[];
  stories: Story[];
  loading: boolean;
  refreshing: boolean;
  usingSampleData: boolean;
  /** Why a live build has no feed: "signin" when the viewer has no account session. */
  error: LoadError | null;
  nextCursor: string | null;
  loadingMore: boolean;
};

const initial: State = {
  items: [],
  stories: [],
  loading: true,
  refreshing: false,
  usingSampleData: false,
  error: null,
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
        error: null,
        nextCursor: feed.nextCursor ?? null,
        loadingMore: false,
      });
    } catch (e) {
      if (!env.sampleContent) {
        const error = loadErrorOf(e);
        // Keep any real posts already on screen if a refresh fails.
        setState((s) => ({ ...s, loading: false, refreshing: false, error }));
        return;
      }
      // No backend yet — show sample data so the screen is demonstrable.
      setState({
        items: sampleFeed,
        stories: sampleStories,
        loading: false,
        refreshing: false,
        usingSampleData: true,
        error: null,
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

  // A background upload (post/reel) just published — pull it into the feed.
  useEffect(() => onPostPublished(() => load("refresh")), [load]);

  return {
    ...state,
    refresh: () => load("refresh"),
    loadMore,
  };
}
