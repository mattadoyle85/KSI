// Current-user + public profile endpoints.
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { mediaUrl, keyFromUrl } from "../storage.js";

export const meRouter = Router();

type MeRow = {
  id: string;
  handle: string;
  name: string;
  email: string | null;
  role: string;
  verified: boolean;
  bio: string | null;
  avatar_key: string | null;
  interests: string[];
};

function serializeMe(u: MeRow, emailVerified?: boolean) {
  return {
    id: u.id,
    handle: u.handle,
    name: u.name,
    email: u.email,
    role: u.role,
    verified: u.verified,
    bio: u.bio,
    avatarUrl: u.avatar_key ? mediaUrl(u.avatar_key) : null,
    interests: u.interests ?? [],
    ...(emailVerified === undefined ? {} : { emailVerified }),
  };
}

const ME_COLUMNS = "id, handle, name, email, role, verified, bio, avatar_key, interests";

// GET /users/me — the signed-in user (upserted by requireAuth).
meRouter.get(
  "/users/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<MeRow>(`select ${ME_COLUMNS} from users where id = $1`, [req.user!.id]);
    if (!r.rowCount) throw new HttpError(404, "user not found");
    res.json(serializeMe(r.rows[0], req.firebaseEmailVerified === true));
  })
);

// PATCH /users/me — update profile: { name?, bio?, avatarUrl?, interests? }.
// avatarUrl is one of our Storage CDN URLs; we store the derived object key.
meRouter.patch(
  "/users/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const sets: string[] = [];
    const params: unknown[] = [];
    const push = (frag: string, val: unknown) => {
      params.push(val);
      sets.push(`${frag} $${params.length}`);
    };

    if (typeof body.name === "string" && body.name.trim()) push("name =", body.name.trim());
    if (typeof body.bio === "string" || body.bio === null) push("bio =", body.bio === null ? null : String(body.bio));
    if (Array.isArray(body.interests)) push("interests =", body.interests.filter((x): x is string => typeof x === "string"));
    if ("avatarUrl" in body) {
      const key = typeof body.avatarUrl === "string" ? keyFromUrl(body.avatarUrl) : null;
      push("avatar_key =", key);
    }
    if (!sets.length) throw new HttpError(400, "nothing to update");

    params.push(req.user!.id);
    const r = await query<MeRow>(
      `update users set ${sets.join(", ")} where id = $${params.length} returning ${ME_COLUMNS}`,
      params
    );
    res.json(serializeMe(r.rows[0]));
  })
);

// GET /users/search?q= — find people to message by name or handle.
// Excludes the caller and anyone either side has blocked. Defined before
// /users/:id so "search" isn't swallowed as an id.
meRouter.get(
  "/users/search",
  requireAuth,
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q) {
      res.json([]);
      return;
    }
    const esc = q.replace(/[%_\\]/g, (m) => "\\" + m); // literal LIKE metacharacters
    const r = await query<{
      id: string;
      handle: string;
      name: string;
      avatar_key: string | null;
      verified: boolean;
    }>(
      `select id, handle, name, avatar_key, verified
         from users
        where id <> $1
          and status <> 'suspended'
          and (name ilike $2 or handle ilike $2)
          and not exists (select 1 from blocks where blocker_id = $1 and blocked_id = users.id)
          and not exists (select 1 from blocks where blocker_id = users.id and blocked_id = $1)
        order by (handle ilike $3) desc, (name ilike $3) desc, name asc
        limit 20`,
      [req.user!.id, `%${esc}%`, `${esc}%`]
    );
    res.json(
      r.rows.map((u) => ({
        id: u.id,
        name: u.name,
        handle: u.handle,
        avatarUrl: u.avatar_key ? mediaUrl(u.avatar_key) : undefined,
        verified: u.verified,
      }))
    );
  })
);

// GET /users/:id — public profile.
meRouter.get(
  "/users/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query(
      `select id, handle, name, bio, interests, verified, created_at
         from users where id = $1 and status <> 'suspended'`,
      [req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "user not found");
    res.json(r.rows[0]);
  })
);
