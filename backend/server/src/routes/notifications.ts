// Activity notifications for the signed-in user.
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler } from "../http.js";
import { mediaUrl } from "../storage.js";

export const notificationsRouter = Router();

const TEXT: Record<string, string> = {
  like: "liked your post",
  comment: "commented on your post",
  follow: "started following you",
  mention: "mentioned you",
  gift: "sent a gift",
  // System notification (no actor): the app renders this as a standalone line
  // and deep-links via `target` ("org:<id>") to the org dashboard.
  charity_approved: "You're approved — finish setting up payouts",
};

function relativeTime(d: Date): string {
  const s = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (s < 60) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days}d`;
  return `${Math.floor(days / 7)}w`;
}

// GET /notifications — newest first.
notificationsRouter.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<{
      id: string;
      type: string;
      target: string | null;
      created_at: Date;
      read_at: Date | null;
      actor_id: string | null;
      actor_name: string | null;
      actor_handle: string | null;
      actor_avatar_key: string | null;
      actor_verified: boolean | null;
    }>(
      `select n.id, n.type, n.target, n.created_at, n.read_at,
              u.id as actor_id, u.name as actor_name, u.handle as actor_handle,
              u.avatar_key as actor_avatar_key, u.verified as actor_verified
         from notifications n
         left join users u on u.id = n.actor_id
        where n.user_id = $1
        order by n.created_at desc
        limit 50`,
      [req.user!.id]
    );
    res.json(
      r.rows.map((n) => ({
        id: n.id,
        type: n.type,
        target: n.target ?? undefined,
        actor: {
          id: n.actor_id ?? "",
          name: n.actor_name ?? "Someone",
          handle: n.actor_handle ?? "",
          avatarUrl: n.actor_avatar_key ? mediaUrl(n.actor_avatar_key) : undefined,
          verified: n.actor_verified ?? false,
        },
        text: TEXT[n.type] ?? "sent you a notification",
        time: relativeTime(n.created_at),
        unread: n.read_at === null,
      }))
    );
  })
);

// GET /notifications/unread-count — { count } for the header bell badge.
notificationsRouter.get(
  "/notifications/unread-count",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<{ count: number }>(
      `select count(*)::int as count from notifications where user_id = $1 and read_at is null`,
      [req.user!.id]
    );
    res.json({ count: r.rows[0].count });
  })
);

// POST /notifications/read-all — mark everything read.
notificationsRouter.post(
  "/notifications/read-all",
  requireAuth,
  asyncHandler(async (req, res) => {
    await query(`update notifications set read_at = now() where user_id = $1 and read_at is null`, [req.user!.id]);
    res.json({ ok: true });
  })
);
