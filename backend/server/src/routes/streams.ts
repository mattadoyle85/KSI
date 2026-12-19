// Live rooms: list/read live streams, go-live + end, chat history + send, and
// viewer presence. Realtime fan-out (STOMP) can layer on top later; chat here
// is persisted over REST so the room works without a broker (the client polls).
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { mediaUrl } from "../storage.js";
import { publish } from "../realtime.js";
import { cloudflareStreamConfigured, createLiveInput, deleteLiveInput } from "../lib/cloudflareStream.js";

export const streamsRouter = Router();

// A viewer counts as present if they've pinged within this window (client
// heartbeats every ~8s).
const VIEWER_WINDOW = "20 seconds";

function relativeIso(d: Date | null): string | null {
  return d ? d.toISOString() : null;
}

type StreamRow = {
  id: string;
  title: string;
  campaign_id: string | null;
  status: string;
  playback_url: string | null;
  started_at: Date;
  host_id: string;
  host_name: string;
  host_handle: string;
  host_avatar_key: string | null;
  host_verified: boolean;
  viewers: number;
};

function toApiStream(r: StreamRow) {
  return {
    id: r.id,
    title: r.title,
    host: {
      id: r.host_id,
      name: r.host_name,
      handle: r.host_handle,
      avatarUrl: r.host_avatar_key ? mediaUrl(r.host_avatar_key) : undefined,
      verified: r.host_verified,
    },
    campaignId: r.campaign_id,
    status: r.status,
    playbackUrl: r.playback_url,
    viewers: Number(r.viewers) || 0,
    startedAt: relativeIso(r.started_at),
  };
}

const STREAM_SELECT = `
  select s.id, s.title, s.campaign_id, s.status, s.playback_url, s.started_at,
         u.id as host_id, u.name as host_name, u.handle as host_handle,
         u.avatar_key as host_avatar_key, u.verified as host_verified,
         (select count(*) from stream_viewers v
            where v.stream_id = s.id and v.last_seen > now() - interval '${VIEWER_WINDOW}') as viewers
    from streams s join users u on u.id = s.host_id`;

// GET /streams — currently-live streams, newest first.
streamsRouter.get(
  "/streams",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const r = await query<StreamRow>(`${STREAM_SELECT} where s.status = 'live' order by s.started_at desc`);
    res.json(r.rows.map(toApiStream));
  })
);

// GET /streams/:id — one stream (live or ended).
streamsRouter.get(
  "/streams/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<StreamRow>(`${STREAM_SELECT} where s.id = $1`, [req.params.id]);
    if (!r.rowCount) throw new HttpError(404, "stream not found");
    res.json(toApiStream(r.rows[0]));
  })
);

// POST /streams — { title, campaignId? }. Go live; the caller is the host.
streamsRouter.post(
  "/streams",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) throw new HttpError(400, "a stream title is required");
    const campaignId = typeof body.campaignId === "string" && body.campaignId ? body.campaignId : null;

    // When a live-video provider is configured, create a live input so the host
    // has somewhere to push the camera and viewers get a real HLS feed. The
    // ingest credentials are returned ONLY to the host on this create response —
    // never via the viewer-facing GET endpoints.
    let provider: string | null = null;
    let providerUid: string | null = null;
    let ingestUrl: string | null = null;
    let ingestKey: string | null = null;
    let playbackUrl: string | null = null;
    let ingest: { whipUrl: string; rtmpsUrl: string; rtmpsKey: string } | null = null;

    if (cloudflareStreamConfigured) {
      const input = await createLiveInput(title);
      provider = "cloudflare";
      providerUid = input.uid;
      ingestUrl = input.whipUrl || input.rtmpsUrl;
      ingestKey = input.rtmpsKey;
      playbackUrl = input.playbackUrl;
      ingest = { whipUrl: input.whipUrl, rtmpsUrl: input.rtmpsUrl, rtmpsKey: input.rtmpsKey };
    }

    const ins = await query<{ id: string }>(
      `insert into streams (host_id, title, campaign_id, provider, provider_uid, ingest_url, ingest_key, playback_url)
       values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
      [req.user!.id, title, campaignId, provider, providerUid, ingestUrl, ingestKey, playbackUrl]
    );
    const r = await query<StreamRow>(`${STREAM_SELECT} where s.id = $1`, [ins.rows[0].id]);
    res.status(201).json({ ...toApiStream(r.rows[0]), ingest });
  })
);

// POST /streams/:id/live — the host's publisher has connected; flip the stream
// from 'starting' to 'live' so it becomes discoverable and viewers' rooms update.
// Host-only and idempotent: calling it on an already-live stream is a no-op OK.
streamsRouter.post(
  "/streams/:id/live",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<{ status: string }>(
      `update streams set status = 'live', started_at = now()
        where id = $1 and host_id = $2 and status = 'starting'
        returning status`,
      [req.params.id, req.user!.id]
    );
    if (!r.rowCount) {
      // Either not the host / no such stream, or it's already live or ended.
      const cur = await query<{ status: string }>(
        `select status from streams where id = $1 and host_id = $2`,
        [req.params.id, req.user!.id]
      );
      if (!cur.rowCount) throw new HttpError(404, "stream not found for this host");
      // Already live (or ended): report current state without erroring so a
      // retry from the client is safe.
      res.json({ ok: true, status: cur.rows[0].status });
      return;
    }
    // Tell everyone watching the room the broadcast is now live.
    publish(`stream:${req.params.id}`, { type: "status", status: "live" });
    res.json({ ok: true, status: "live" });
  })
);

// POST /streams/:id/end — the host ends their broadcast.
streamsRouter.post(
  "/streams/:id/end",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<{ provider: string | null; provider_uid: string | null }>(
      `update streams set status = 'ended', ended_at = now()
        where id = $1 and host_id = $2 and status in ('starting','live')
        returning provider, provider_uid`,
      [req.params.id, req.user!.id]
    );
    if (!r.rowCount) throw new HttpError(404, "live stream not found for this host");
    // Let watching rooms know the broadcast is over.
    publish(`stream:${req.params.id}`, { type: "status", status: "ended" });
    // Tear down the provider's live input (best-effort — don't fail the request
    // if cleanup errors; the recording/VOD is unaffected).
    const ended = r.rows[0];
    if (ended.provider === "cloudflare" && ended.provider_uid) {
      deleteLiveInput(ended.provider_uid).catch((e) =>
        console.error(`[streams] Cloudflare live input cleanup failed for ${ended.provider_uid}:`, e)
      );
    }
    res.json({ ok: true });
  })
);

type ChatRow = {
  id: string;
  kind: string;
  body: string;
  amount_cents: number | null;
  currency: string | null;
  created_at: Date;
  author_id: string;
  author_name: string;
  author_handle: string;
  author_avatar_key: string | null;
  author_verified: boolean;
};

function toChatMessage(r: ChatRow) {
  return {
    id: r.id,
    author: {
      id: r.author_id,
      name: r.author_name,
      handle: r.author_handle,
      avatarUrl: r.author_avatar_key ? mediaUrl(r.author_avatar_key) : undefined,
      verified: r.author_verified,
    },
    text: r.body,
    createdAt: r.created_at.toISOString(),
    kind: r.kind,
    ...(r.amount_cents != null ? { amount: r.amount_cents / 100, currency: r.currency ?? "USD" } : {}),
  };
}

const CHAT_SELECT = `
  select m.id, m.kind, m.body, m.amount_cents, m.currency, m.created_at,
         u.id as author_id, u.name as author_name, u.handle as author_handle,
         u.avatar_key as author_avatar_key, u.verified as author_verified
    from stream_messages m join users u on u.id = m.author_id`;

// GET /streams/:id/chat — last 200 messages, oldest first.
streamsRouter.get(
  "/streams/:id/chat",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<ChatRow>(
      `${CHAT_SELECT} where m.stream_id = $1 order by m.created_at desc limit 200`,
      [req.params.id]
    );
    res.json(r.rows.reverse().map(toChatMessage));
  })
);

// POST /streams/:id/chat — { text }. Persist a chat message; returns it.
streamsRouter.post(
  "/streams/:id/chat",
  requireAuth,
  asyncHandler(async (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) throw new HttpError(400, "message text required");
    const exists = await query(`select 1 from streams where id = $1`, [req.params.id]);
    if (!exists.rowCount) throw new HttpError(404, "stream not found");
    const ins = await query<{ id: string }>(
      `insert into stream_messages (stream_id, author_id, kind, body) values ($1, $2, 'message', $3) returning id`,
      [req.params.id, req.user!.id, text]
    );
    const r = await query<ChatRow>(`${CHAT_SELECT} where m.id = $1`, [ins.rows[0].id]);
    const message = toChatMessage(r.rows[0]);
    // Fan out to everyone watching the room (the sender dedupes by id).
    publish(`stream:${req.params.id}`, { type: "chat", message });
    res.status(201).json(message);
  })
);

// POST /streams/:id/viewer/heartbeat — mark presence; returns live viewer count.
streamsRouter.post(
  "/streams/:id/viewer/heartbeat",
  requireAuth,
  asyncHandler(async (req, res) => {
    const exists = await query(`select 1 from streams where id = $1`, [req.params.id]);
    if (!exists.rowCount) throw new HttpError(404, "stream not found");
    await query(
      `insert into stream_viewers (stream_id, viewer_id, last_seen) values ($1, $2, now())
       on conflict (stream_id, viewer_id) do update set last_seen = now()`,
      [req.params.id, req.user!.id]
    );
    const c = await query<{ viewers: number }>(
      `select count(*) as viewers from stream_viewers
        where stream_id = $1 and last_seen > now() - interval '${VIEWER_WINDOW}'`,
      [req.params.id]
    );
    res.json({ viewers: Number(c.rows[0].viewers) || 0 });
  })
);

// POST /streams/:id/viewer/leave — drop presence on exit.
streamsRouter.post(
  "/streams/:id/viewer/leave",
  requireAuth,
  asyncHandler(async (req, res) => {
    await query(`delete from stream_viewers where stream_id = $1 and viewer_id = $2`, [req.params.id, req.user!.id]);
    res.json({ ok: true });
  })
);
