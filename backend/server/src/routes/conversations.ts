// Direct messaging: inbox, thread, send, and find-or-create a 1:1 conversation.
// Shapes match the app's messages screens (Conversation / DMMessage).
import { Router } from "express";
import { query, tx } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { mediaUrl } from "../storage.js";
import { publish } from "../realtime.js";
import { notBlocked } from "../lib/visibility.js";

export const conversationsRouter = Router();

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

type OtherUser = {
  uid: string;
  uname: string;
  uhandle: string;
  uavatar_key: string | null;
  uverified: boolean;
};
function authorFrom(r: OtherUser) {
  return {
    id: r.uid,
    name: r.uname,
    handle: r.uhandle,
    avatarUrl: r.uavatar_key ? mediaUrl(r.uavatar_key) : undefined,
    verified: r.uverified,
  };
}

const OTHER_COLS = `other.id as uid, other.name as uname, other.handle as uhandle,
                    other.avatar_key as uavatar_key, other.verified as uverified`;

// GET /conversations — inbox: the other participant + the latest message.
conversationsRouter.get(
  "/conversations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<
      OtherUser & {
        id: string;
        m_id: string | null;
        sender_id: string | null;
        body: string | null;
        m_created: Date | null;
        unread: boolean;
      }
    >(
      `select c.id, ${OTHER_COLS},
              lm.id as m_id, lm.sender_id, lm.body, lm.created_at as m_created,
              coalesce(lm.created_at > coalesce(me.last_read_at, 'epoch'::timestamptz) and lm.sender_id <> $1, false) as unread
         from conversation_participants me
         join conversations c on c.id = me.conversation_id
         join conversation_participants op on op.conversation_id = c.id and op.user_id <> $1
         join users other on other.id = op.user_id
         left join lateral (
           select id, sender_id, body, created_at
             from dm_messages where conversation_id = c.id
             order by created_at desc limit 1
         ) lm on true
        where me.user_id = $1 and ${notBlocked("$1", "op.user_id")}
        order by coalesce(lm.created_at, c.created_at) desc`,
      [req.user!.id]
    );
    res.json(
      r.rows.map((row) => ({
        id: row.id,
        user: authorFrom(row),
        unread: row.unread,
        messages: row.m_id
          ? [
              {
                id: row.m_id,
                from: row.sender_id === req.user!.id ? "me" : "them",
                text: row.body,
                time: relativeTime(row.m_created!),
              },
            ]
          : [],
      }))
    );
  })
);

/** Load the other participant of a 1:1 conversation, or throw 404 if the caller
 *  isn't in it or either side has blocked the other. The thread is only hidden:
 *  it comes back if the block is lifted. */
async function otherParticipant(conversationId: string, viewerId: string) {
  const r = await query<OtherUser>(
    `select ${OTHER_COLS}
       from conversation_participants me
       join conversation_participants op on op.conversation_id = me.conversation_id and op.user_id <> me.user_id
       join users other on other.id = op.user_id
      where me.conversation_id = $1 and me.user_id = $2
        and ${notBlocked("$2", "op.user_id")}
      limit 1`,
    [conversationId, viewerId]
  );
  if (!r.rowCount) throw new HttpError(404, "conversation not found");
  return r.rows[0];
}

// GET /conversations/:id — full thread (marks it read).
conversationsRouter.get(
  "/conversations/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const other = await otherParticipant(req.params.id, req.user!.id);
    const msgs = await query<{ id: string; sender_id: string; body: string; created_at: Date }>(
      `select id, sender_id, body, created_at from dm_messages where conversation_id = $1 order by created_at asc`,
      [req.params.id]
    );
    await query(`update conversation_participants set last_read_at = now() where conversation_id = $1 and user_id = $2`, [
      req.params.id,
      req.user!.id,
    ]);
    res.json({
      id: req.params.id,
      user: authorFrom(other),
      unread: false,
      messages: msgs.rows.map((m) => ({
        id: m.id,
        from: m.sender_id === req.user!.id ? "me" : "them",
        text: m.body,
        time: relativeTime(m.created_at),
      })),
    });
  })
);

// POST /conversations/:id/messages — { text }. Returns the created DMMessage.
conversationsRouter.post(
  "/conversations/:id/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) throw new HttpError(400, "message text required");
    const other = await otherParticipant(req.params.id, req.user!.id); // participant guard
    const r = await query<{ id: string; created_at: Date }>(
      `insert into dm_messages (conversation_id, sender_id, body) values ($1, $2, $3) returning id, created_at`,
      [req.params.id, req.user!.id, text]
    );
    const time = relativeTime(r.rows[0].created_at);

    // Push to the open thread (both sides localize `from` by senderId), and nudge
    // each participant's inbox so previews/badges update live.
    publish(`conversation:${req.params.id}`, {
      type: "dm",
      message: { id: r.rows[0].id, senderId: req.user!.id, text, time },
    });
    for (const uid of [req.user!.id, other.uid]) {
      publish(`user:${uid}`, { type: "inbox", conversationId: req.params.id });
    }

    res.status(201).json({ id: r.rows[0].id, from: "me", text, time });
  })
);

// POST /conversations — { userId }. Find-or-create a 1:1 conversation.
conversationsRouter.post(
  "/conversations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = typeof req.body?.userId === "string" ? req.body.userId : "";
    if (!userId || userId === req.user!.id) throw new HttpError(400, "a valid userId is required");
    const target = await query(`select 1 from users where id = $2 and ${notBlocked("$1", "users.id")}`, [
      req.user!.id,
      userId,
    ]);
    if (!target.rowCount) throw new HttpError(404, "user not found");

    const existing = await query<{ id: string }>(
      `select c.id
         from conversations c
         join conversation_participants a on a.conversation_id = c.id and a.user_id = $1
         join conversation_participants b on b.conversation_id = c.id and b.user_id = $2
        limit 1`,
      [req.user!.id, userId]
    );
    if (existing.rowCount) {
      res.json({ id: existing.rows[0].id });
      return;
    }
    const id = await tx(async (client) => {
      const c = await client.query<{ id: string }>(`insert into conversations default values returning id`);
      const cid = c.rows[0].id;
      await client.query(
        `insert into conversation_participants (conversation_id, user_id) values ($1, $2), ($1, $3)`,
        [cid, req.user!.id, userId]
      );
      return cid;
    });
    res.status(201).json({ id });
  })
);
