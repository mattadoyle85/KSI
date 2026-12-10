/**
 * Live-stream metadata + the list of currently-live streams. Reads the backend
 * when one is configured, otherwise falls back to the bundled sample so the
 * live room and Discover still render in a no-backend build.
 */
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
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

/** One stream by id. `live` is true only when it came from the backend. */
export function useStream(streamId: string) {
  const [stream, setStream] = useState<StreamInfo>(() => sampleStream(streamId));
  const [live, setLive] = useState(false);

  useEffect(() => {
    let active = true;
    if (!env.apiConfigured) return; // static demo uses the sample stream
    (async () => {
      try {
        const s = await api.get<ApiStream>(`/streams/${streamId}`);
        if (active) {
          setStream(normalize(s));
          setLive(true);
        }
      } catch {
        // keep sample fallback
      }
    })();
    return () => {
      active = false;
    };
  }, [streamId]);

  return { stream, live };
}

/** Currently-live streams, or null when there's no backend (caller uses samples). */
export function useLiveStreams() {
  const [streams, setStreams] = useState<StreamInfo[] | null>(null);

  useEffect(() => {
    let active = true;
    if (!env.apiConfigured) return; // static demo uses sample streams
    (async () => {
      try {
        const list = await api.get<ApiStream[]>("/streams");
        if (active) setStreams(list.map(normalize));
      } catch {
        if (active) setStreams(null);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return streams;
}
