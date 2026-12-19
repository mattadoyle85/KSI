/**
 * Live-stream metadata + the list of currently-live streams. Reads the backend
 * when one is configured; only a no-backend build uses the bundled sample, so
 * the live room and Discover still render there.
 */
import { useEffect, useState } from "react";
import { api, loadErrorOf, type LoadError } from "@/lib/api";
import { subscribe } from "@/lib/realtime";
import { env } from "@/lib/env";
import type { Author } from "@/features/feed/types";
import type { StreamInfo } from "./types";
import { sampleStream } from "./sampleLive";

type ApiStream = {
  id: string;
  title: string;
  host: Author;
  campaignId: string | null;
  status: string;
  playbackUrl: string | null;
  viewers: number;
  startedAt: string | null;
};

function normalize(s: ApiStream): StreamInfo {
  return {
    id: s.id,
    title: s.title,
    host: s.host,
    viewers: s.viewers,
    playbackUrl: s.playbackUrl ?? undefined,
    startedAt: s.startedAt ?? new Date().toISOString(),
    campaignId: s.campaignId,
    status: s.status,
  };
}

/** One stream by id; null while loading or when a live build has no such stream. */
export function useStream(streamId: string) {
  const [stream, setStream] = useState<StreamInfo | null>(() => (env.sampleContent ? sampleStream(streamId) : null));
  const [loading, setLoading] = useState(env.apiConfigured);
  const [error, setError] = useState<LoadError | null>(null);
  // Bumped to re-fetch when the backend signals the stream went live (so a room
  // opened while the host was still "starting" picks up the playback URL).
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    if (!env.apiConfigured) return; // static demo uses the sample stream
    setStream(null);
    setError(null);
    setLoading(true);
    (async () => {
      try {
        const s = await api.get<ApiStream>(`/streams/${streamId}`);
        if (active) setStream(normalize(s));
      } catch (e) {
        // stays null: no such stream, or it couldn't be loaded
        if (active) setError(loadErrorOf(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [streamId, reload]);

  // Follow live status pushes on the room channel: refetch when it goes live
  // (to get the now-available playback URL), and reflect an "ended" immediately.
  useEffect(() => {
    if (!env.apiConfigured) return;
    const unsub = subscribe(`stream:${streamId}`, (frame) => {
      if (frame.type !== "status") return;
      if (frame.status === "live") setReload((n) => n + 1);
      else if (frame.status === "ended") setStream((prev) => (prev ? { ...prev, status: "ended" } : prev));
    });
    return unsub;
  }, [streamId]);

  return { stream, loading, error };
}

/** Currently-live streams, or null when there's no backend (caller uses samples). */
export function useLiveStreams() {
  const [streams, setStreams] = useState<StreamInfo[] | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [loading, setLoading] = useState(env.apiConfigured);

  useEffect(() => {
    let active = true;
    if (!env.apiConfigured) return; // static demo uses sample streams
    (async () => {
      try {
        const list = await api.get<ApiStream[]>("/streams");
        if (active) setStreams(list.map(normalize));
      } catch (e) {
        if (active) {
          setStreams(null);
          setError(loadErrorOf(e));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return { streams, loading, error };
}
