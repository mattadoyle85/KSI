// Discover reads: the explore grid, the clips feed and cross-entity search.
// All three return members' posts or profiles, so like /feed, /posts/:id and
// /users/search they need a signed-in user. (Guests can still read /campaigns
// and /charities directly.)
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { mediaUrl } from "../storage.js";
import { POST_SELECT, assemble, type PostRow } from "./posts.js";
import { CAMPAIGN_SELECT } from "./campaigns.js";

export const discoverRouter = Router();

const EXPLORE_PAGE = 30;
const CLIPS_LIMIT = 50;
const SEARCH_LIMIT = 20;
const SEARCH_MAX_CHARS = 100;

/** SQL: the user `u` is not suspended and neither side has blocked the other ($1 = viewer). */
const VISIBLE_USER = `u.status <> 'suspended'
  and not exists (select 1 from blocks b
                   where (b.blocker_id = $1 and b.blocked_id = u.id)
                      or (b.blocker_id = u.id and b.blocked_id = $1))`;

// Discover shows public posts only. Followers-only posts stay in /feed, even
// for people who follow the author.
const PUBLIC_POST = `p.visibility = 'public' and ${VISIBLE_USER}`;

// Cursor = "<created_at ISO>_<post id>". The id breaks ties so posts sharing a
// timestamp are neither skipped nor repeated. JS dates only hold milliseconds,
// so the SQL side compares and sorts on created_at truncated to the same.
const CREATED_MS = `date_trunc('milliseconds', p.created_at)`;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function parseCursor(raw: unknown): { createdAt: Date; id: string } | null {
  if (raw === undefined || raw === "") return null;
  const [iso, id, ...rest] = typeof raw === "string" ? raw.split("_") : [];
  const createdAt = new Date(iso ?? "");
  if (!id || rest.length || !UUID.test(id) || Number.isNaN(createdAt.getTime())) {
    throw new HttpError(400, "invalid cursor");
  }
  return { createdAt, id };
}

// GET /explore?cursor= — recent public posts with media: { items, nextCursor }.
discoverRouter.get(
  "/explore",
  requireAuth,
  asyncHandler(async (req, res) => {
    const cursor = parseCursor(req.query.cursor);
    const params: unknown[] = [req.user!.id, EXPLORE_PAGE + 1];
    let where = `where ${PUBLIC_POST}
      and exists (select 1 from post_media pm join media m on m.id = pm.media_id
                   where pm.post_id = p.id and m.status = 'ready')`;
    if (cursor) {
      params.push(cursor.createdAt, cursor.id);
      where += ` and (${CREATED_MS}, p.id) < ($3::timestamptz, $4::uuid)`;
    }
    const r = await query<PostRow>(`${POST_SELECT} ${where} order by ${CREATED_MS} desc, p.id desc limit $2`, params);
    const page = r.rows.slice(0, EXPLORE_PAGE);
    const last = page[page.length - 1];
    res.json({
      items: await assemble(page),
      nextCursor: last && r.rows.length > EXPLORE_PAGE ? `${last.created_at.toISOString()}_${last.id}` : null,
    });
  })
);

// GET /feed/topics?cursor= — the Home "Topics" feed. Public posts whose own
// topic TAGS overlap the viewer's chosen topics (array overlap on posts.tags vs
// users.interests). Posts carry no tags yet fall back to the author sharing a
// topic, so existing content still surfaces. Follows the viewer's chosen Topics:
// change them in Settings → Your topics and this feed changes with them. Empty
// when the viewer has picked no topics yet (the client then prompts them to
// choose). Same cursor shape and page size as /explore.
discoverRouter.get(
  "/feed/topics",
  requireAuth,
  asyncHandler(async (req, res) => {
    const cursor = parseCursor(req.query.cursor);
    const params: unknown[] = [req.user!.id, EXPLORE_PAGE + 1];
    let where = `where ${PUBLIC_POST}
      and (
        p.tags && (select interests from users where id = $1)
        or (cardinality(p.tags) = 0 and u.interests && (select interests from users where id = $1))
      )
      and exists (select 1 from post_media pm join media m on m.id = pm.media_id
                   where pm.post_id = p.id and m.status = 'ready')`;
    if (cursor) {
      params.push(cursor.createdAt, cursor.id);
      where += ` and (${CREATED_MS}, p.id) < ($3::timestamptz, $4::uuid)`;
    }
    const r = await query<PostRow>(`${POST_SELECT} ${where} order by ${CREATED_MS} desc, p.id desc limit $2`, params);
    const page = r.rows.slice(0, EXPLORE_PAGE);
    const last = page[page.length - 1];
    res.json({
      items: await assemble(page),
      nextCursor: last && r.rows.length > EXPLORE_PAGE ? `${last.created_at.toISOString()}_${last.id}` : null,
    });
  })
);

// GET /clips — newest public video posts, as a plain array.
discoverRouter.get(
  "/clips",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<PostRow>(
      `${POST_SELECT}
        where ${PUBLIC_POST}
          and exists (select 1 from post_media pm join media m on m.id = pm.media_id
                       where pm.post_id = p.id and m.type = 'video' and m.status = 'ready')
        order by p.created_at desc, p.id desc
        limit $2`,
      [req.user!.id, CLIPS_LIMIT]
    );
    res.json(await assemble(r.rows));
  })
);

// GET /search?q= — people, approved charities and active campaigns whose name,
// handle or title contains q: { people, charities, campaigns }.
discoverRouter.get(
  "/search",
  requireAuth,
  asyncHandler(async (req, res) => {
    const raw = typeof req.query.q === "string" ? req.query.q : "";
    const q = raw.replace(/\0/g, "").trim().slice(0, SEARCH_MAX_CHARS); // Postgres text can't hold NUL
    if (!q) {
      res.json({ people: [], charities: [], campaigns: [] });
      return;
    }
    const esc = q.replace(/[%_\\]/g, (m) => "\\" + m); // literal LIKE metacharacters
    const contains = `%${esc}%`;
    const prefix = `${esc}%`;

    const [people, charities, campaigns] = await Promise.all([
      query<{ id: string; handle: string; name: string; avatar_key: string | null; verified: boolean }>(
        `select u.id, u.handle, u.name, u.avatar_key, u.verified
           from users u
          where (u.name ilike $2 or u.handle ilike $2) and ${VISIBLE_USER}
          order by (u.handle ilike $3) desc, (u.name ilike $3) desc, u.name asc, u.id
          limit $4`,
        [req.user!.id, contains, prefix, SEARCH_LIMIT]
      ),
      query(
        `select id, name, country, status, true as verified
           from charities
          where status = 'approved' and name ilike $1
          order by (name ilike $2) desc, name asc, id
          limit $3`,
        [contains, prefix, SEARCH_LIMIT]
      ),
      query(
        `${CAMPAIGN_SELECT}
          where c.status = 'active' and ch.status = 'approved' and c.title ilike $1
          order by (c.title ilike $2) desc, c.created_at desc, c.id
          limit $3`,
        [contains, prefix, SEARCH_LIMIT]
      ),
    ]);

    res.json({
      people: people.rows.map((u) => ({
        id: u.id,
        name: u.name,
        handle: u.handle,
        avatarUrl: u.avatar_key ? mediaUrl(u.avatar_key) : undefined,
        verified: u.verified,
      })),
      charities: charities.rows,
      campaigns: campaigns.rows,
    });
  })
);
