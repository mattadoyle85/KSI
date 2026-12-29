// Feed, posts, comments, engagement, stories and profile reads. Media lives in
// Firebase Storage (see storage.ts); here we only join the stored keys and map
// them to CDN URLs for the client.
import { Router } from "express";
import { query, tx } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { mediaUrl } from "../storage.js";
import { giveTargetsForUsers } from "../lib/giveTarget.js";
import { createNotification, notify } from "../lib/notify.js";

export const postsRouter = Router();

const FEED_PAGE = 20;

type Author = {
  id: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  verified: boolean;
  isFollowing?: boolean;
  // The campaign a Give on this author's posts funds (their charity's main
  // campaign). Absent when the author isn't a connected person — no Give button.
  giveCampaignId?: string;
};

function authorFrom(row: {
  author_id: string;
  author_name: string;
  author_handle: string;
  author_avatar_key: string | null;
  author_verified: boolean;
  author_is_following?: boolean;
}): Author {
  return {
    id: row.author_id,
    name: row.author_name,
    handle: row.author_handle,
    avatarUrl: row.author_avatar_key ? mediaUrl(row.author_avatar_key) : undefined,
    verified: row.author_verified,
    isFollowing: row.author_is_following ?? undefined,
  };
}

/** Short relative time, e.g. "now", "5m", "2h", "3d", "2w". */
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

export type PostRow = {
  id: string;
  caption: string | null;
  like_count: number;
  comment_count: number;
  share_count: number;
  created_at: Date;
  author_id: string;
  author_name: string;
  author_handle: string;
  author_avatar_key: string | null;
  author_verified: boolean;
  author_is_following: boolean;
  prayed: boolean;
  saved: boolean;
  reshared: boolean;
  boosted_at: Date | null;
  campaign_id: string | null;
  tags: string[] | null;
};

export const POST_SELECT = `
  select p.id, p.caption, p.like_count, p.comment_count, p.share_count, p.created_at, p.boosted_at, p.campaign_id, p.tags,
         u.id as author_id, u.name as author_name, u.handle as author_handle,
         u.avatar_key as author_avatar_key, u.verified as author_verified,
         exists(select 1 from follows f where f.follower_id = $1 and f.followee_id = u.id) as author_is_following,
         exists(select 1 from reactions r where r.post_id = p.id and r.user_id = $1 and r.comment_id is null) as prayed,
         exists(select 1 from saves s where s.post_id = p.id and s.user_id = $1) as saved,
         exists(select 1 from reshares rs where rs.post_id = p.id and rs.user_id = $1) as reshared
    from posts p
    join users u on u.id = p.author_id`;

// SQL visibility rules; $1 is always the viewer. Use them in any query that
// returns members' posts, stories or profiles.

/** User `u` is not suspended and neither side has blocked the other. */
const USER_VISIBLE = `u.status <> 'suspended'
  and not exists (select 1 from blocks b
                   where (b.blocker_id = $1 and b.blocked_id = u.id)
                      or (b.blocker_id = u.id and b.blocked_id = $1))`;

/** Post `p` by author `u` is public, the viewer's own, or by someone they follow. */
const POST_VISIBLE = `${USER_VISIBLE}
  and (p.visibility = 'public'
       or p.author_id = $1
       or exists (select 1 from follows f where f.follower_id = $1 and f.followee_id = p.author_id))`;

/** 404 unless the viewer may see the post, so a hidden post looks like a missing one. */
async function assertPostVisible(viewerId: string, postId: string): Promise<void> {
  const r = await query(
    `select 1 from posts p join users u on u.id = p.author_id where p.id = $2 and ${POST_VISIBLE}`,
    [viewerId, postId]
  );
  if (!r.rowCount) throw new HttpError(404, "post not found");
}

/** Attach ordered media (image carousel / video) to a set of posts. */
async function mediaByPost(postIds: string[]): Promise<Map<string, { type: string; url: string; status: string }[]>> {
  const map = new Map<string, { type: string; url: string; status: string }[]>();
  if (!postIds.length) return map;
  const r = await query<{ post_id: string; type: string; storage_key: string; status: string }>(
    `select pm.post_id, m.type, m.storage_key, m.status
       from post_media pm join media m on m.id = pm.media_id
      where pm.post_id = any($1)
      order by pm.post_id, pm.ordinal`,
    [postIds]
  );
  for (const row of r.rows) {
    const list = map.get(row.post_id) ?? [];
    list.push({ type: row.type, url: mediaUrl(row.storage_key), status: row.status });
    map.set(row.post_id, list);
  }
  return map;
}

function toFeedItem(p: PostRow, media: { type: string; url: string; status: string }[] = []) {
  const images = media.filter((m) => m.type === "image").map((m) => m.url);
  const video = media.find((m) => m.type === "video");
  return {
    id: p.id,
    kind: "post" as const,
    author: authorFrom(p),
    createdAt: p.created_at.toISOString(),
    caption: p.caption ?? undefined,
    prayerCount: p.like_count,
    commentCount: p.comment_count,
    shareCount: p.share_count,
    prayed: p.prayed,
    saved: p.saved,
    reshared: p.reshared,
    imageUrl: images[0],
    images: images.length ? images : undefined,
    videoUrl: video?.url,
    mediaType: video ? ("video" as const) : images.length ? ("image" as const) : undefined,
    mediaStatus: media[0]?.status,
    campaignId: p.campaign_id ?? undefined,
    tags: p.tags && p.tags.length ? p.tags : undefined,
  };
}

export async function assemble(rows: PostRow[]) {
  const media = await mediaByPost(rows.map((r) => r.id));
  // Resolve each distinct author's give target once, then hang it on the author
  // so the app can show a Give button on any post by a connected person.
  const authorIds = [...new Set(rows.map((r) => r.author_id))];
  const giveTargets = await giveTargetsForUsers(authorIds);
  return rows.map((r) => {
    const item = toFeedItem(r, media.get(r.id) ?? []);
    const giveCampaignId = giveTargets.get(r.author_id);
    if (giveCampaignId) item.author.giveCampaignId = giveCampaignId;
    return item;
  });
}

// ── Feed ─────────────────────────────────────────────────────────────────────
// GET /feed?cursor=<ISO> — public posts + people you follow + your own, newest
// first, keyset-paginated on created_at.
postsRouter.get(
  "/feed",
  requireAuth,
  asyncHandler(async (req, res) => {
    const cursor = typeof req.query.cursor === "string" ? new Date(req.query.cursor) : null;
    const params: unknown[] = [req.user!.id];
    let where = `where ${POST_VISIBLE}`;
    // Keyset on the post's feed rank: a boosted post sorts by its boost time, so
    // boosting resurfaces it to the top; everything else sorts by created_at.
    if (cursor && !Number.isNaN(cursor.getTime())) {
      params.push(cursor);
      where += ` and coalesce(p.boosted_at, p.created_at) < $${params.length}`;
    }
    params.push(FEED_PAGE + 1);
    const r = await query<PostRow>(
      `${POST_SELECT} ${where} order by coalesce(p.boosted_at, p.created_at) desc limit $${params.length}`,
      params
    );
    const hasMore = r.rows.length > FEED_PAGE;
    const page = r.rows.slice(0, FEED_PAGE);
    const items = await assemble(page);
    const last = page[page.length - 1];
    const nextCursor = hasMore ? (last.boosted_at ?? last.created_at).toISOString() : null;
    res.json({ items, nextCursor });
  })
);

// GET /stories — one ring per author with active (unexpired) stories.
postsRouter.get(
  "/stories",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<{
      id: string;
      author_id: string;
      author_name: string;
      author_handle: string;
      author_avatar_key: string | null;
      author_verified: boolean;
      seen: boolean;
    }>(
      `select distinct on (s.author_id) s.id,
              u.id as author_id, u.name as author_name, u.handle as author_handle,
              u.avatar_key as author_avatar_key, u.verified as author_verified,
              exists(select 1 from story_views v where v.story_id = s.id and v.viewer_id = $1) as seen
         from stories s join users u on u.id = s.author_id
        where s.expires_at > now() and ${USER_VISIBLE}
        order by s.author_id, s.created_at desc`,
      [req.user!.id]
    );
    res.json(r.rows.map((row) => ({ id: row.id, author: authorFrom(row), seen: row.seen })));
  })
);

// POST /stories — { frames: [{ kind, mediaId?, bgGradient?, text?, textColor? }] }.
// Creates one story expiring in 24h. Image/video frames must reference the
// caller's own, finalized media; text frames need text (+ optional gradient).
postsRouter.post(
  "/stories",
  requireAuth,
  asyncHandler(async (req, res) => {
    type InFrame = {
      kind: "image" | "video" | "text";
      mediaId?: string;
      bgGradient?: string[];
      text?: string;
      textColor?: string;
    };
    const raw = Array.isArray((req.body ?? {}).frames) ? ((req.body as Record<string, unknown>).frames as unknown[]) : [];
    const frames: InFrame[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const kind = o.kind;
      if (kind !== "image" && kind !== "video" && kind !== "text") throw new HttpError(400, "invalid frame kind");
      if ((kind === "image" || kind === "video") && typeof o.mediaId !== "string")
        throw new HttpError(400, "a media frame needs a mediaId");
      if (kind === "text" && !(typeof o.text === "string" && o.text.trim())) throw new HttpError(400, "a text frame needs text");
      frames.push({
        kind,
        mediaId: typeof o.mediaId === "string" ? o.mediaId : undefined,
        bgGradient: Array.isArray(o.bgGradient) ? o.bgGradient.filter((x): x is string => typeof x === "string") : undefined,
        text: typeof o.text === "string" ? o.text : undefined,
        textColor: typeof o.textColor === "string" ? o.textColor : undefined,
      });
    }
    if (!frames.length) throw new HttpError(400, "a story needs at least one frame");

    const mediaIds = frames.filter((f) => f.mediaId).map((f) => f.mediaId!);
    if (mediaIds.length) {
      const owned = await query<{ id: string }>(
        `select id from media where id = any($1) and owner_id = $2 and status = 'ready'`,
        [mediaIds, req.user!.id]
      );
      if (owned.rowCount !== new Set(mediaIds).size) throw new HttpError(400, "media not found or not ready");
    }

    const storyId = await tx(async (client) => {
      const ins = await client.query<{ id: string }>(
        `insert into stories (author_id, expires_at) values ($1, now() + interval '24 hours') returning id`,
        [req.user!.id]
      );
      const id = ins.rows[0].id;
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        await client.query(
          `insert into story_frames (story_id, ordinal, kind, media_id, bg_gradient, text, text_color)
             values ($1, $2, $3, $4, $5, $6, $7)`,
          [id, i, f.kind, f.mediaId ?? null, f.bgGradient && f.bgGradient.length ? f.bgGradient : null, f.text ?? null, f.textColor ?? null]
        );
      }
      return id;
    });
    res.status(201).json({ id: storyId });
  })
);

// GET /users/:id/stories — frames of a user's active (unexpired) stories for the
// viewer, oldest story first. Marks the author's active stories seen for the
// caller so the rail ring greys out.
postsRouter.get(
  "/users/:id/stories",
  requireAuth,
  asyncHandler(async (req, res) => {
    const authorId = req.params.id;
    const author = await query<{
      author_id: string;
      author_name: string;
      author_handle: string;
      author_avatar_key: string | null;
      author_verified: boolean;
    }>(
      `select u.id as author_id, u.name as author_name, u.handle as author_handle,
              u.avatar_key as author_avatar_key, u.verified as author_verified
         from users u where u.id = $2 and ${USER_VISIBLE}`,
      [req.user!.id, authorId]
    );
    if (!author.rowCount) throw new HttpError(404, "user not found");

    const r = await query<{
      kind: "image" | "video" | "text";
      storage_key: string | null;
      bg_gradient: string[] | null;
      text: string | null;
      text_color: string | null;
      created_at: Date;
    }>(
      `select f.kind, m.storage_key, f.bg_gradient, f.text, f.text_color, s.created_at
         from stories s
         join story_frames f on f.story_id = s.id
         left join media m on m.id = f.media_id
        where s.author_id = $1 and s.expires_at > now()
        order by s.created_at asc, f.ordinal asc`,
      [authorId]
    );

    await query(
      `insert into story_views (story_id, viewer_id)
         select s.id, $2 from stories s where s.author_id = $1 and s.expires_at > now()
       on conflict do nothing`,
      [authorId, req.user!.id]
    );

    res.json({
      author: authorFrom(author.rows[0]),
      frames: r.rows.map((f) => ({
        kind: f.kind,
        uri: f.storage_key ? mediaUrl(f.storage_key) : undefined,
        bg: f.bg_gradient && f.bg_gradient.length >= 2 ? [f.bg_gradient[0], f.bg_gradient[1]] : undefined,
        text: f.text ?? undefined,
        textColor: f.text_color ?? undefined,
        createdAt: f.created_at,
      })),
    });
  })
);

// ── Create / read / delete a post ─────────────────────────────────────────────
// POST /posts — { caption?, mediaIds?: string[], visibility? }. Media must be
// the caller's own, already finalized. mediaType is derived from the media rows.
postsRouter.post(
  "/posts",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const caption = typeof body.caption === "string" ? body.caption.trim() || null : null;
    const visibility = body.visibility === "followers" ? "followers" : "public";
    const mediaIds = Array.isArray(body.mediaIds) ? body.mediaIds.filter((x): x is string => typeof x === "string") : [];
    if (!caption && mediaIds.length === 0) throw new HttpError(400, "a post needs a caption or media");

    // Topic tags: slugs the Home "Topics" feed filters on. Sanitise to kebab-case
    // slugs, de-duplicate and cap at 8 so a post can't carry arbitrary payloads.
    const tags = Array.isArray(body.tags)
      ? Array.from(
          new Set(
            body.tags
              .filter((x): x is string => typeof x === "string")
              .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40))
              .filter(Boolean)
          )
        ).slice(0, 8)
      : [];

    // People tags: ids of members tagged in the post (distinct from the topic
    // `tags` slugs above). Sanitise to unique id strings, cap at 20, then keep
    // only real users the author may see (exists + neither side blocked).
    const requestedTagIds = Array.isArray(body.taggedUserIds)
      ? Array.from(new Set(body.taggedUserIds.filter((x): x is string => typeof x === "string"))).slice(0, 20)
      : [];
    let taggedUserIds: string[] = [];
    if (requestedTagIds.length) {
      const visible = await query<{ id: string }>(
        `select u.id from users u where u.id = any($2) and ${USER_VISIBLE}`,
        [req.user!.id, requestedTagIds]
      );
      taggedUserIds = visible.rows.map((row) => row.id);
    }

    if (mediaIds.length) {
      const owned = await query<{ id: string }>(
        `select id from media where id = any($1) and owner_id = $2 and status = 'ready'`,
        [mediaIds, req.user!.id]
      );
      if (owned.rowCount !== mediaIds.length) throw new HttpError(400, "media not found or not ready");
    }

    const postId = await tx(async (client) => {
      const ins = await client.query<{ id: string }>(
        `insert into posts (author_id, caption, visibility, tags) values ($1, $2, $3, $4) returning id`,
        [req.user!.id, caption, visibility, tags]
      );
      const id = ins.rows[0].id;
      for (let i = 0; i < mediaIds.length; i++) {
        await client.query(
          `insert into post_media (post_id, ordinal, media_id) values ($1, $2, $3)`,
          [id, i, mediaIds[i]]
        );
      }
      for (const taggedId of taggedUserIds) {
        await client.query(`insert into post_tags (post_id, user_id) values ($1, $2) on conflict do nothing`, [
          id,
          taggedId,
        ]);
        // Mirror the seed's notification insert; skip tagging yourself.
        if (taggedId !== req.user!.id) {
          await client.query(
            `insert into notifications (user_id, type, actor_id, target) values ($1, 'mention', $2, $3)`,
            [taggedId, req.user!.id, `post:${id}`]
          );
        }
      }
      return id;
    });

    const r = await query<PostRow>(`${POST_SELECT} where p.id = $2`, [req.user!.id, postId]);
    res.status(201).json((await assemble(r.rows))[0]);
  })
);

// GET /posts/:id — a single post.
postsRouter.get(
  "/posts/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<PostRow>(`${POST_SELECT} where p.id = $2 and ${POST_VISIBLE}`, [
      req.user!.id,
      req.params.id,
    ]);
    if (!r.rowCount) throw new HttpError(404, "post not found");
    res.json((await assemble(r.rows))[0]);
  })
);

// DELETE /posts/:id — author (or admin/moderator) only.
postsRouter.delete(
  "/posts/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user!.role === "admin" || req.user!.role === "moderator";
    const r = await query(
      `delete from posts where id = $1 and ($2 or author_id = $3)`,
      [req.params.id, isAdmin, req.user!.id]
    );
    if (!r.rowCount) throw new HttpError(404, "post not found");
    res.status(204).end();
  })
);

// ── Engagement ────────────────────────────────────────────────────────────────
// POST /posts/:id/like — toggle. Returns { liked, likeCount }.
postsRouter.post(
  "/posts/:id/like",
  requireAuth,
  asyncHandler(async (req, res) => {
    await assertPostVisible(req.user!.id, req.params.id);
    const out = await tx(async (client) => {
      const existing = await client.query(
        `select id from reactions where user_id = $1 and post_id = $2 and comment_id is null and type = 'like'`,
        [req.user!.id, req.params.id]
      );
      let liked: boolean;
      if (existing.rowCount) {
        await client.query(`delete from reactions where id = $1`, [existing.rows[0].id]);
        liked = false;
      } else {
        await client.query(
          `insert into reactions (user_id, post_id, type) values ($1, $2, 'like')`,
          [req.user!.id, req.params.id]
        );
        liked = true;
      }
      const upd = await client.query<{ like_count: number; author_id: string }>(
        `update posts set like_count = greatest(0, like_count + $2) where id = $1 returning like_count, author_id`,
        [req.params.id, liked ? 1 : -1]
      );
      if (!upd.rowCount) throw new HttpError(404, "post not found");
      // Notify the post's author on a new like (not on unlike). Collapsed into an
      // existing unread like from the same person so like/unlike churn is quiet.
      if (liked) {
        await createNotification((sql, params) => client.query(sql, params), {
          userId: upd.rows[0].author_id,
          type: "like",
          actorId: req.user!.id,
          target: `post:${req.params.id}`,
        });
      }
      return { liked, likeCount: upd.rows[0].like_count };
    });
    res.json(out);
  })
);

// POST /posts/:id/save — toggle bookmark. Returns { saved }.
postsRouter.post(
  "/posts/:id/save",
  requireAuth,
  asyncHandler(async (req, res) => {
    await assertPostVisible(req.user!.id, req.params.id);
    const del = await query(`delete from saves where user_id = $1 and post_id = $2`, [req.user!.id, req.params.id]);
    if (del.rowCount) {
      res.json({ saved: false });
      return;
    }
    await query(`insert into saves (user_id, post_id) values ($1, $2) on conflict do nothing`, [
      req.user!.id,
      req.params.id,
    ]);
    res.json({ saved: true });
  })
);

// GET /me/saved — the signed-in user's bookmarked posts (Profile → Saved tab),
// newest-saved first. Returns full post items (same shape as the feed).
postsRouter.get(
  "/me/saved",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<PostRow>(
      `${POST_SELECT}
         join saves sv on sv.post_id = p.id and sv.user_id = $1
        order by sv.created_at desc
        limit 90`,
      [req.user!.id]
    );
    const items = await assemble(r.rows);
    res.json(items);
  })
);

// POST /posts/:id/share — bump the external-share counter (copy link, email,
// native share sheet). Reposting a post onto your own profile is a SEPARATE
// action — see /posts/:id/reshare — so an external share never reposts.
postsRouter.post(
  "/posts/:id/share",
  requireAuth,
  asyncHandler(async (req, res) => {
    await assertPostVisible(req.user!.id, req.params.id);
    const r = await query<{ share_count: number }>(
      `update posts set share_count = share_count + 1 where id = $1 returning share_count`,
      [req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "post not found");
    res.json({ ok: true, shareCount: r.rows[0].share_count });
  })
);

// POST /posts/:id/reshare — toggle a repost onto the caller's profile (shows in
// their Reshares tab), mirroring the like toggle. Kept separate from /share and
// from share_count: a repost is a deliberate act, not an external share. Returns
// { reshared, reshareCount }. (The one-tap repost button that calls this is Round 2.)
postsRouter.post(
  "/posts/:id/reshare",
  requireAuth,
  asyncHandler(async (req, res) => {
    await assertPostVisible(req.user!.id, req.params.id);
    const out = await tx(async (client) => {
      const existing = await client.query(`select 1 from reshares where user_id = $1 and post_id = $2`, [
        req.user!.id,
        req.params.id,
      ]);
      let reshared: boolean;
      if (existing.rowCount) {
        await client.query(`delete from reshares where user_id = $1 and post_id = $2`, [req.user!.id, req.params.id]);
        reshared = false;
      } else {
        await client.query(`insert into reshares (user_id, post_id) values ($1, $2) on conflict do nothing`, [
          req.user!.id,
          req.params.id,
        ]);
        reshared = true;
      }
      const cnt = await client.query<{ n: number }>(`select count(*)::int as n from reshares where post_id = $1`, [
        req.params.id,
      ]);
      return { reshared, reshareCount: cnt.rows[0].n };
    });
    res.json(out);
  })
);

// ── Comments ──────────────────────────────────────────────────────────────────
// GET /posts/:id/comments
postsRouter.get(
  "/posts/:id/comments",
  requireAuth,
  asyncHandler(async (req, res) => {
    await assertPostVisible(req.user!.id, req.params.id);
    const r = await query<{
      id: string;
      body: string;
      created_at: Date;
      author_id: string;
      author_name: string;
      author_handle: string;
      author_avatar_key: string | null;
      author_verified: boolean;
    }>(
      `select c.id, c.body, c.created_at,
              u.id as author_id, u.name as author_name, u.handle as author_handle,
              u.avatar_key as author_avatar_key, u.verified as author_verified
         from comments c join users u on u.id = c.author_id
        where c.post_id = $1
        order by c.created_at asc`,
      [req.params.id]
    );
    res.json(r.rows.map((row) => ({ id: row.id, author: authorFrom(row), text: row.body, time: relativeTime(row.created_at) })));
  })
);

// POST /posts/:id/comments — { text }. Returns the created comment.
postsRouter.post(
  "/posts/:id/comments",
  requireAuth,
  asyncHandler(async (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) throw new HttpError(400, "comment text required");
    await assertPostVisible(req.user!.id, req.params.id);
    const created = await tx(async (client) => {
      const ins = await client.query<{ id: string; created_at: Date }>(
        `insert into comments (post_id, author_id, body) values ($1, $2, $3) returning id, created_at`,
        [req.params.id, req.user!.id, text]
      );
      const upd = await client.query<{ author_id: string }>(
        `update posts set comment_count = comment_count + 1 where id = $1 returning author_id`,
        [req.params.id]
      );
      // Notify the post's author. Collapsed into an existing unread comment from
      // the same person on this post so a burst of comments is one row.
      if (upd.rows[0]) {
        await createNotification((sql, params) => client.query(sql, params), {
          userId: upd.rows[0].author_id,
          type: "comment",
          actorId: req.user!.id,
          target: `post:${req.params.id}`,
        });
      }
      return ins.rows[0];
    });
    // Include the author's avatar so the posted comment keeps the user's profile
    // picture (req.user has no avatar_key, so read it alongside).
    const av = await query<{ avatar_key: string | null }>(`select avatar_key from users where id = $1`, [req.user!.id]);
    res.status(201).json({
      id: created.id,
      author: {
        id: req.user!.id,
        name: req.user!.name,
        handle: req.user!.handle,
        verified: req.user!.verified,
        avatarUrl: av.rows[0]?.avatar_key ? mediaUrl(av.rows[0].avatar_key) : undefined,
      },
      text,
      time: relativeTime(created.created_at),
    });
  })
);

// ── Profile reads + follow ─────────────────────────────────────────────────────
// GET /users/:id/profile
postsRouter.get(
  "/users/:id/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<{
      id: string;
      name: string;
      handle: string;
      avatar_key: string | null;
      bio: string | null;
      verified: boolean;
      posts: string;
      followers: string;
      following: string;
      is_following: boolean;
    }>(
      `select u.id, u.name, u.handle, u.avatar_key, u.bio, u.verified,
              (select count(*) from posts p where p.author_id = u.id) as posts,
              (select count(*) from follows f where f.followee_id = u.id) as followers,
              (select count(*) from follows f where f.follower_id = u.id) as following,
              exists(select 1 from follows f where f.follower_id = $1 and f.followee_id = u.id) as is_following
         from users u
        where u.id = $2 and ${USER_VISIBLE}`,
      [req.user!.id, req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "user not found");
    const u = r.rows[0];
    res.json({
      id: u.id,
      name: u.name,
      handle: u.handle,
      avatarUrl: u.avatar_key ? mediaUrl(u.avatar_key) : null,
      bio: u.bio,
      verified: u.verified,
      posts: Number(u.posts),
      followers: Number(u.followers),
      following: Number(u.following),
      isFollowing: u.is_following,
    });
  })
);

// GET /users/:id/posts — grid of a user's posts (id + cover image).
postsRouter.get(
  "/users/:id/posts",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<PostRow>(
      `${POST_SELECT} where p.author_id = $2 and ${POST_VISIBLE} order by p.created_at desc limit 60`,
      [req.user!.id, req.params.id]
    );
    const items = await assemble(r.rows);
    res.json(
      items.map((p) => ({
        id: p.id,
        // Keep the image cover and the video URL distinct: a video's cover is a
        // first frame of the clip, not an <img> of the mp4 (which renders blank).
        imageUrl: p.imageUrl ?? null,
        videoUrl: p.videoUrl ?? null,
        mediaType: p.videoUrl ? "video" : "image",
      }))
    );
  })
);

// GET /users/:id/reshares — grid of posts this user has reshared, newest reshare
// first, each still visible to the viewer. Same shape as GET /users/:id/posts;
// `id` is the ORIGINAL post id.
postsRouter.get(
  "/users/:id/reshares",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<PostRow>(
      `${POST_SELECT}
         join reshares rs on rs.post_id = p.id and rs.user_id = $2
        where ${POST_VISIBLE}
        order by rs.created_at desc
        limit 60`,
      [req.user!.id, req.params.id]
    );
    const items = await assemble(r.rows);
    res.json(
      items.map((p) => ({
        id: p.id,
        imageUrl: p.imageUrl ?? null,
        videoUrl: p.videoUrl ?? null,
        mediaType: p.videoUrl ? "video" : "image",
      }))
    );
  })
);

// GET /users/:id/tagged — grid of posts this user is tagged in, newest first,
// each visible to the viewer. Same shape as GET /users/:id/posts.
postsRouter.get(
  "/users/:id/tagged",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<PostRow>(
      `${POST_SELECT}
         join post_tags pt on pt.post_id = p.id and pt.user_id = $2
        where ${POST_VISIBLE}
        order by pt.created_at desc
        limit 60`,
      [req.user!.id, req.params.id]
    );
    const items = await assemble(r.rows);
    res.json(
      items.map((p) => ({
        id: p.id,
        imageUrl: p.imageUrl ?? null,
        videoUrl: p.videoUrl ?? null,
        mediaType: p.videoUrl ? "video" : "image",
      }))
    );
  })
);

// POST /users/:id/block — block a user (and drop any follow either way).
postsRouter.post(
  "/users/:id/block",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user!.id) throw new HttpError(400, "cannot block yourself");
    await tx(async (client) => {
      await client.query(`insert into blocks (blocker_id, blocked_id) values ($1, $2) on conflict do nothing`, [
        req.user!.id,
        req.params.id,
      ]);
      await client.query(
        `delete from follows where (follower_id = $1 and followee_id = $2) or (follower_id = $2 and followee_id = $1)`,
        [req.user!.id, req.params.id]
      );
    });
    res.json({ blocked: true });
  })
);

// DELETE /users/:id/block — unblock.
postsRouter.delete(
  "/users/:id/block",
  requireAuth,
  asyncHandler(async (req, res) => {
    await query(`delete from blocks where blocker_id = $1 and blocked_id = $2`, [req.user!.id, req.params.id]);
    res.json({ blocked: false });
  })
);

// POST /users/:id/follow — toggle. Returns { following }.
postsRouter.post(
  "/users/:id/follow",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user!.id) throw new HttpError(400, "cannot follow yourself");
    const del = await query(`delete from follows where follower_id = $1 and followee_id = $2`, [
      req.user!.id,
      req.params.id,
    ]);
    if (del.rowCount) {
      res.json({ following: false });
      return;
    }
    await query(`insert into follows (follower_id, followee_id) values ($1, $2) on conflict do nothing`, [
      req.user!.id,
      req.params.id,
    ]);
    // Notify the followed user (no target → the row deep-links to the follower's
    // profile). Collapsed into an existing unread follow so re-follow is quiet.
    await notify({ userId: req.params.id, type: "follow", actorId: req.user!.id });
    res.json({ following: true });
  })
);
