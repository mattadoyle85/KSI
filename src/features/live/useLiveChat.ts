/**
 * Live-room realtime. With a backend configured it connects over STOMP
 * (subscribe to the stream topic, publish to chat.send). Offline, it seeds
 * sample messages and simulates incoming chat so the room feels live.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Client } from "@stomp/stompjs";
import { createStompClient, destinations } from "@/lib/ws";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";
import type { Author } from "@/features/feed/types";
import type { ChatMessage } from "./types";
import { sampleMessages, randomMessage, sampleStream } from "./sampleLive";

export function useLiveChat(streamId: string) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>(sampleMessages);
  const [connected, setConnected] = useState(false);
  const [viewers, setViewers] = useState(sampleStream(streamId).viewers);
  const clientRef = useRef<Client | null>(null);
  const live = env.hasBackend;

  const append = useCallback((m: ChatMessage) => {
    setMessages((prev) => [...prev.slice(-199), m]);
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
    return () => {
      client.deactivate();
      clientRef.current = null;
    };
  }, [streamId, live, append]);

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
