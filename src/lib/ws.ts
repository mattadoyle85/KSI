/**
 * Realtime client (STOMP over WebSocket) — the original app used @stomp/stompjs
 * for live-stream chat, viewer presence, moderation events and notifications.
 *
 * Destinations recovered from the bundle:
 *   SEND  -> /app/chat.send, /app/chat.delete
 *   SUB   -> /topic/stream/{id}        (stream chat broadcast)
 *            /user/queue/notifications (per-user notifications)
 *            /user/queue/moderation    (moderation events)
 *            /user/queue/errors        (per-user errors)
 */
import { Client, IMessage } from "@stomp/stompjs";
import { env } from "./env";
import { tokenStore } from "./storage";

export function createStompClient() {
  return new Client({
    brokerURL: env.wsUrl,
    connectHeaders: (() => {
      const t = tokenStore.get();
      const headers: Record<string, string> = {};
      if (t) headers.Authorization = `Bearer ${t}`;
      return headers;
    })(),
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
  });
}

export const destinations = {
  chatSend: "/app/chat.send",
  chatDelete: "/app/chat.delete",
  streamTopic: (streamId: string) => `/topic/stream/${streamId}`,
  userNotifications: "/user/queue/notifications",
  userModeration: "/user/queue/moderation",
  userErrors: "/user/queue/errors",
} as const;

export type { IMessage };
