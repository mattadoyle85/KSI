/**
 * Live-room realtime. With a backend configured it loads chat history, then
 * receives new messages over the app's WebSocket layer (channel stream:<id>);
 * sending persists over REST and the backend fans it out. A poll fallback keeps
 * messages flowing if the socket drops. Offline, it seeds sample messages and
 * simulates incoming chat so the room feels live.
 */
import { useCallback, useEffect, useState } from "react";
import { subscribe, realtimeConnected } from "@/lib/realtime";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";
import type { Author } from "@/features/feed/types";
import type { ChatMessage } from "./types";
import { sampleMessages, randomMessage, sampleStream } from "./sampleLive";

// Realtime only runs against a real backend; the static demo uses the sample
// simulation below.
const live = env.apiConfigured;

/** Append any messages not already present (used by the chat poll fallback). */
function mergeById(prev: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const seen = new Set(prev.map((m) => m.id));
  const added = incoming.filter((m) => !seen.has(m.id));
  return added.length ? [...prev, ...added].slice(-200) : prev;
}

export function useLiveChat(streamId: string) {
  const { user } = useAuth();
  // Live mode starts empty (history + realtime come from the backend);
  // offline seeds the sample conversation.
  const [messages, setMessages] = useState<ChatMessage[]>(live ? [] : sampleMessages);
  const [connected, setConnected] = useState(false);
  const [viewers, setViewers] = useState(live ? 0 : sampleStream(streamId).viewers);

  const append = useCallback((m: ChatMessage) => {
    setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev.slice(-199), m]));
  }, []);

  useEffect(() => {
    if (!live) {
      // Offline: simulate chat + gently fluctuating viewer count.
      const chat = setInterval(() => append(randomMessage()), 3500);
      const vc = setInterval(
        () => setViewers((v) => Math.max(0, v + Math.floor(Math.random() * 7) - 3)),
        5000
      );
      return () => {
        clearInterval(chat);
        clearInterval(vc);
      };
    }

    let active = true;

    // 1. Load persisted chat history.
    api
      .get<ChatMessage[]>(`/streams/${streamId}/chat`)
      .then((history) => {
        if (active) setMessages(history);
      })
      .catch(() => {});

    // 2. Join presence + poll the viewer count.
    const heartbeat = () =>
      api
        .post<{ viewers: number }>(`/streams/${streamId}/viewer/heartbeat`)
        .then((r) => {
          if (active) setViewers(r.viewers);
        })
        .catch(() => {});
    heartbeat();
    const presence = setInterval(heartbeat, 8000);

    // 3. Subscribe to the live chat channel over the app WebSocket.
    const unsubscribe = subscribe(`stream:${streamId}`, (frame) => {
      if (frame.type === "chat" && frame.message) append(frame.message as ChatMessage);
    });

    // 4. Reflect connection state, and while the socket is down poll chat
    //    history so messages from others still arrive.
    const tick = setInterval(() => {
      const up = realtimeConnected();
      if (active) setConnected(up);
      if (up) return;
      api
        .get<ChatMessage[]>(`/streams/${streamId}/chat`)
        .then((history) => active && setMessages((prev) => mergeById(prev, history)))
        .catch(() => {});
    }, 4000);

    return () => {
      active = false;
      clearInterval(presence);
      clearInterval(tick);
      unsubscribe();
      api.post(`/streams/${streamId}/viewer/leave`).catch(() => {});
    };
  }, [streamId, append]);

  const me: Author = {
    id: user?.id ?? "me",
    name: user?.name ?? "You",
    handle: "you",
  };

  const send = useCallback(
    (text: string) => {
      const body = text.trim();
      if (!body) return;
      if (live) {
        // Persist over REST; the backend broadcasts to the room. Appending the
        // saved message here means the sender sees it instantly, and the echoed
        // broadcast is deduped by id.
        api
          .post<ChatMessage>(`/streams/${streamId}/chat`, { text: body })
          .then((saved) => append(saved))
          .catch(() => {});
      } else {
        // Offline echo so the input feels responsive.
        append({
          id: `me${Date.now()}`,
          author: me,
          text: body,
          createdAt: new Date().toISOString(),
          kind: "message",
        });
      }
    },
    [live, streamId, append, me]
  );

  return { messages, connected, viewers, live, send };
}
