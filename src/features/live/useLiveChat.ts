/**
 * Live-room realtime. With a backend configured it connects over STOMP
 * (subscribe to the stream topic, publish to chat.send). Offline, it seeds
 * sample messages and simulates incoming chat so the room feels live.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Client } from "@stomp/stompjs";
import { createStompClient, destinations } from "@/lib/ws";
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
  const clientRef = useRef<Client | null>(null);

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

    // 3. Subscribe to the live chat topic over STOMP.
    const client = createStompClient();
    client.onConnect = () => {
      setConnected(true);
      client.subscribe(destinations.streamTopic(streamId), (frame) => {
        try {
          append(JSON.parse(frame.body) as ChatMessage);
        } catch {
          /* ignore malformed frames */
        }
      });
    };
    client.onWebSocketClose = () => setConnected(false);
    client.activate();
    clientRef.current = client;

    // 4. Fallback: while STOMP isn't connected, poll chat history so messages
    //    from others still arrive (works without a realtime broker).
    const pollChat = setInterval(() => {
      if (clientRef.current?.connected) return;
      api
        .get<ChatMessage[]>(`/streams/${streamId}/chat`)
        .then((history) => active && setMessages((prev) => mergeById(prev, history)))
        .catch(() => {});
    }, 4000);

    return () => {
      active = false;
      clearInterval(presence);
      clearInterval(pollChat);
      api.post(`/streams/${streamId}/viewer/leave`).catch(() => {});
      client.deactivate();
      clientRef.current = null;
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
      if (live && clientRef.current?.connected) {
        clientRef.current.publish({
          destination: destinations.chatSend,
          body: JSON.stringify({ streamId, text: body }),
        });
      } else if (live) {
        // Backend but no broker connected — persist over REST and append the
        // saved message (the poll fallback would pick it up anyway).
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
