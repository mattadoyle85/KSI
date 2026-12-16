// In-house realtime layer: a WebSocket server mounted at /ws that lets clients
// subscribe to channels and receive pushes. Postgres stays the source of truth
// — routes persist a message over REST as usual, then call publish() to fan it
// out to subscribers. No broker, no third party.
//
// Channels:
//   stream:<id>        live-room chat (any authenticated viewer)
//   conversation:<id>  a 1:1 DM thread (participants only)
//   presence:<id>      whether a user is online
//   user:<id>          a user's own inbox signal (self only)
// A block closes stream, conversation and presence channels between two people.
//
// Client protocol (JSON text frames):
//   → { type: "subscribe", channel }      ← { type: "subscribed", channel }
//   → { type: "unsubscribe", channel }
//   → { type: "ping" }                    ← { type: "pong" }
//   server pushes:  { channel, type, ...payload }
import WebSocket from "ws";
import type { Server as HttpServer, IncomingMessage } from "http";
import { verifyIdToken } from "./firebase.js";
import { query } from "./db.js";
import { notBlocked } from "./lib/visibility.js";

type Client = {
  socket: WebSocket;
  userId: string;
  channels: Set<string>;
  alive: boolean;
};

const clients = new Set<Client>();
const channelClients = new Map<string, Set<Client>>();
// Open-socket count per user → online when > 0.
const onlineCounts = new Map<string, number>();

function isOnline(userId: string): boolean {
  return (onlineCounts.get(userId) ?? 0) > 0;
}

function markOnline(userId: string) {
  const n = (onlineCounts.get(userId) ?? 0) + 1;
  onlineCounts.set(userId, n);
  if (n === 1) publish(`presence:${userId}`, { type: "presence", userId, online: true });
}

function markOffline(userId: string) {
  const n = (onlineCounts.get(userId) ?? 0) - 1;
  if (n <= 0) {
    onlineCounts.delete(userId);
    publish(`presence:${userId}`, { type: "presence", userId, online: false });
  } else {
    onlineCounts.set(userId, n);
  }
}

function joinChannel(c: Client, channel: string) {
  c.channels.add(channel);
  let set = channelClients.get(channel);
  if (!set) {
    set = new Set();
    channelClients.set(channel, set);
  }
  set.add(c);
}

function leaveChannel(c: Client, channel: string) {
  c.channels.delete(channel);
  const set = channelClients.get(channel);
  if (set) {
    set.delete(c);
    if (!set.size) channelClients.delete(channel);
  }
}

function dropClient(c: Client) {
  if (!clients.has(c)) return; // idempotent: close + error + heartbeat can all fire
  for (const ch of [...c.channels]) leaveChannel(c, ch);
  clients.delete(c);
  markOffline(c.userId);
}

/** May this user listen on this channel? */
async function canSubscribe(userId: string, channel: string): Promise<boolean> {
  if (channel === `user:${userId}`) return true; // only your own inbox signal
  const [kind, id] = channel.split(":");
  const sql = kind && id ? CHANNEL_RULES[kind] : undefined;
  if (!sql) return false;
  try {
    return !!(await query(sql, [userId, id])).rowCount;
  } catch (e) {
    console.error("[realtime] subscribe check failed:", (e as Error).message); // e.g. an id that is not a uuid
    return false;
  }
}

// Each returns a row when user $1 may listen to the channel with id $2.
const CHANNEL_RULES: Record<string, string | undefined> = {
  stream: `select 1 from streams s where s.id = $2 and ${notBlocked("$1", "s.host_id")}`,
  presence: `select 1 from users u where u.id = $2 and ${notBlocked("$1", "u.id")}`,
  conversation: `select 1
                   from conversation_participants me
                   join conversation_participants op
                     on op.conversation_id = me.conversation_id and op.user_id <> me.user_id
                  where me.conversation_id = $2 and me.user_id = $1
                    and ${notBlocked("$1", "op.user_id")}`,
};

/** After a block: close any channel either person already has open that they may
 *  no longer listen on, so the block applies at once, not on the next reconnect. */
export async function separateUsers(a: string, b: string): Promise<void> {
  for (const c of [...clients]) {
    if (c.userId !== a && c.userId !== b) continue;
    for (const channel of [...c.channels]) {
      if (!(await canSubscribe(c.userId, channel))) leaveChannel(c, channel);
    }
  }
}

/** Fan a payload out to everyone subscribed to `channel`. Safe to call for a
 *  channel with no listeners. The channel name is injected so a multiplexed
 *  client can route the frame. Users in `except` are skipped. */
export function publish(channel: string, payload: Record<string, unknown>, except?: Set<string>): void {
  const set = channelClients.get(channel);
  if (!set || !set.size) return;
  const frame = JSON.stringify({ channel, ...payload });
  for (const c of set) {
    if (except?.has(c.userId)) continue;
    if (c.socket.readyState === WebSocket.OPEN) {
      try {
        c.socket.send(frame);
      } catch {
        /* a failing socket will be reaped by the heartbeat */
      }
    }
  }
}

export function initRealtime(server: HttpServer): WebSocket.Server {
  const wss = new WebSocket.Server({ server, path: "/ws" });

  wss.on("connection", async (socket: WebSocket, req: IncomingMessage) => {
    // Authenticate from ?token=<firebase id token> (RN WebSocket can't set
    // headers, so the token rides in the query string).
    let userId: string;
    try {
      const url = new URL(req.url ?? "", "http://localhost");
      const token = url.searchParams.get("token");
      if (!token) throw new Error("no token");
      const decoded = await verifyIdToken(token);
      const u = await query<{ id: string }>(`select id from users where firebase_uid = $1`, [decoded.uid]);
      if (!u.rowCount) throw new Error("unknown user");
      userId = u.rows[0]!.id;
    } catch {
      socket.close(4401, "unauthorized");
      return;
    }

    const client: Client = { socket, userId, channels: new Set(), alive: true };
    clients.add(client);
    markOnline(userId);
    socket.send(JSON.stringify({ type: "ready" }));

    socket.on("pong", () => {
      client.alive = true;
    });

    socket.on("message", async (data: WebSocket.Data) => {
      let msg: { type?: string; channel?: string };
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (msg.type === "subscribe" && typeof msg.channel === "string") {
        if (await canSubscribe(userId, msg.channel)) {
          joinChannel(client, msg.channel);
          socket.send(JSON.stringify({ type: "subscribed", channel: msg.channel }));
          // Presence channels get the current state immediately on join.
          if (msg.channel.startsWith("presence:")) {
            const uid = msg.channel.slice("presence:".length);
            socket.send(JSON.stringify({ channel: msg.channel, type: "presence", userId: uid, online: isOnline(uid) }));
          }
        } else {
          socket.send(JSON.stringify({ type: "error", channel: msg.channel, error: "forbidden" }));
        }
      } else if (msg.type === "unsubscribe" && typeof msg.channel === "string") {
        leaveChannel(client, msg.channel);
      } else if (msg.type === "typing" && typeof msg.channel === "string") {
        // Ephemeral (not persisted). Only relay on a channel the client has
        // joined; subscribers localize by userId.
        if (client.channels.has(msg.channel)) publish(msg.channel, { type: "typing", userId });
      } else if (msg.type === "ping") {
        socket.send(JSON.stringify({ type: "pong" }));
      }
    });

    socket.on("close", () => dropClient(client));
    socket.on("error", () => dropClient(client));
  });

  // Heartbeat: terminate sockets that stopped answering (dead mobile networks).
  const heartbeat = setInterval(() => {
    for (const c of clients) {
      if (!c.alive) {
        c.socket.terminate();
        dropClient(c);
        continue;
      }
      c.alive = false;
      try {
        c.socket.ping();
      } catch {
        /* ignore */
      }
    }
  }, 30000);
  wss.on("close", () => clearInterval(heartbeat));

  console.log("[ksi-server] realtime (ws) mounted at /ws");
  return wss;
}
