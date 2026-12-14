/**
 * Realtime client for the in-house WebSocket layer (backend: src/realtime.ts).
 *
 * One multiplexed socket for the whole app: subscribe to a channel with a
 * handler, get pushes routed by channel, and the socket auto-(re)connects with
 * backoff while anything is subscribed. Sending still goes over REST — the
 * backend persists then fans the message out here.
 *
 * Only runs against a real backend (env.apiConfigured); the static/demo build
 * has no server to connect to.
 */
import { env } from "./env";
import { tokenStore } from "./storage";

type Frame = { channel?: string; type?: string; [k: string]: unknown };
type Handler = (frame: Frame) => void;

const handlers = new Map<string, Set<Handler>>();
let socket: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let backoff = 1000;
let wantOpen = false;

function send(obj: Record<string, unknown>) {
  if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(obj));
}

function connect() {
  if (!env.apiConfigured) return; // realtime only against a real backend
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;
  const token = tokenStore.get();
  if (!token) return; // not signed in yet; a later subscribe retries

  wantOpen = true;
  const sep = env.wsUrl.includes("?") ? "&" : "?";
  const ws = new WebSocket(`${env.wsUrl}${sep}token=${encodeURIComponent(token)}`);
  socket = ws;

  ws.onopen = () => {
    backoff = 1000;
    for (const channel of handlers.keys()) send({ type: "subscribe", channel });
  };
  ws.onmessage = (e) => {
    let frame: Frame;
    try {
      frame = JSON.parse(typeof e.data === "string" ? e.data : "");
    } catch {
      return;
    }
    if (!frame || typeof frame.channel !== "string") return;
    const set = handlers.get(frame.channel);
    if (set) for (const h of [...set]) h(frame);
  };
  ws.onerror = () => {
    try {
      ws.close();
    } catch {
      /* ignore */
    }
  };
  ws.onclose = () => {
    if (socket === ws) socket = null;
    if (wantOpen && handlers.size) scheduleReconnect();
  };
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, backoff);
  backoff = Math.min(backoff * 2, 15000);
}

/** True when the socket is up (used by chat hooks to gate a poll fallback). */
export function realtimeConnected(): boolean {
  return !!socket && socket.readyState === WebSocket.OPEN;
}

/**
 * Send an ephemeral signal (e.g. "typing") on a channel. Best-effort: dropped
 * silently if the socket isn't open. Only meaningful on a channel you've
 * subscribed to — the backend relays it to that channel's subscribers.
 */
export function signal(channel: string, type: string): void {
  send({ type, channel });
}

/**
 * Subscribe to a channel. Returns an unsubscribe function. The socket opens on
 * the first subscription and closes once the last one goes away.
 */
export function subscribe(channel: string, handler: Handler): () => void {
  let set = handlers.get(channel);
  const firstForChannel = !set;
  if (!set) {
    set = new Set();
    handlers.set(channel, set);
  }
  set.add(handler);

  if (!socket) connect();
  else if (socket.readyState === WebSocket.OPEN && firstForChannel) send({ type: "subscribe", channel });

  return () => {
    const s = handlers.get(channel);
    if (!s) return;
    s.delete(handler);
    if (!s.size) {
      handlers.delete(channel);
      send({ type: "unsubscribe", channel });
    }
    if (!handlers.size) {
      wantOpen = false;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (socket) {
        try {
          socket.close();
        } catch {
          /* ignore */
        }
        socket = null;
      }
    }
  };
}
