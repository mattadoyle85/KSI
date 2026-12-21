// Current-user + public profile endpoints.
import { Router } from "express";
import { query, tx } from "../db.js";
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
  notif_prefs: Record<string, boolean> | null;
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
    notifPrefs: u.notif_prefs ?? {},
    ...(emailVerified === undefined ? {} : { emailVerified }),
  };
}

const ME_COLUMNS = "id, handle, name, email, role, verified, bio, avatar_key, interests, notif_prefs";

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
    // Notification preferences: a small bag of boolean toggles. Stored as jsonb,
    // so cast the parameter explicitly (pg won't infer jsonb from a JS object).
    if (body.notifPrefs && typeof body.notifPrefs === "object" && !Array.isArray(body.notifPrefs)) {
      const prefs: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(body.notifPrefs as Record<string, unknown>)) {
        if (typeof v === "boolean") prefs[k] = v;
      }
      params.push(JSON.stringify(prefs));
      sets.push(`notif_prefs = $${params.length}::jsonb`);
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

// GET /users/me/blocks — accounts the caller has blocked (Settings → Privacy →
// Blocked accounts). Defined before /users/:id so "me" isn't read as an id.
meRouter.get(
  "/users/me/blocks",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await query<{
      id: string;
      handle: string;
      name: string;
      avatar_key: string | null;
      verified: boolean;
    }>(
      `select u.id, u.handle, u.name, u.avatar_key, u.verified
         from blocks b join users u on u.id = b.blocked_id
        where b.blocker_id = $1
        order by b.created_at desc`,
      [req.user!.id]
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

// GET /users/me/export — a JSON copy of the caller's own data (Settings →
// Privacy → Export my data). Downloaded client-side as a file.
meRouter.get(
  "/users/me/export",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.user!.id;
    const [me, posts, donations, comments, following, followers, saves] = await Promise.all([
      query<MeRow>(`select ${ME_COLUMNS}, created_at from users where id = $1`, [id]),
      query(`select id, caption, visibility, like_count, comment_count, created_at from posts where author_id = $1 order by created_at desc`, [id]),
      query(`select id, campaign_id, amount_cents, currency, fee_covered, anonymous, message, status, created_at from donations where donor_id = $1 order by created_at desc`, [id]),
      query(`select id, post_id, body, created_at from comments where author_id = $1 order by created_at desc`, [id]),
      query(`select followee_id, created_at from follows where follower_id = $1`, [id]),
      query(`select follower_id, created_at from follows where followee_id = $1`, [id]),
      query(`select post_id, created_at from saves where user_id = $1`, [id]),
    ]);
    if (!me.rowCount) throw new HttpError(404, "user not found");
    res.setHeader("Content-Disposition", 'attachment; filename="ksi-data-export.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      account: serializeMe(me.rows[0]),
      posts: posts.rows,
      donations: donations.rows,
      comments: comments.rows,
      following: following.rows,
      followers: followers.rows,
      saves: saves.rows,
    });
  })
);

// DELETE /users/me — permanently delete the caller's account and the content
// that cascades from it (posts, comments, donations keep an anonymized record
// via on-delete-set-null). Irreversible; the client confirms first and then
// signs out. Firebase sign-out + record removal are independent, so a client
// should also delete the Firebase user if it wants the login gone too.
meRouter.delete(
  "/users/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    await tx(async (client) => {
      await client.query(`delete from users where id = $1`, [req.user!.id]);
    });
    res.json({ ok: true });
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

// GET /users/me/memberships — the charities AND campaigns the caller is
// connected to, each with their role. Feeds the app's "what I run" navigation
// list, so fields are minimal. Defined before /users/:id so "me" isn't read as
// an id.
//   charities[]: explicit charity-scope links UNION the legacy submittedBy link
//     (as 'owner'), deduped by charity id (explicit role wins). Same shape as
//     GET /charities plus a `role` field. Owners first, then name.
//   campaigns[]: scope='campaign' links -> { id, title, charityId, charityName,
//     role }, oldest first.
meRouter.get(
  "/users/me/memberships",
  requireAuth,
  asyncHandler(async (req, res) => {
    const uid = req.user!.id;
    const [charities, campaigns] = await Promise.all([
      query<{
        id: string;
        name: string;
        country: string | null;
        status: string;
        verified: boolean;
        logoKey: string | null;
        heroKey: string | null;
        role: string;
      }>(
        `with explicit as (
           select cm.charity_id, cm.role
             from charity_members cm
            where cm.user_id = $1 and cm.scope = 'charity'
         ),
         legacy as (
           select distinct ca.charity_id, 'owner'::text as role
             from charity_applications ca
            where ca.payload->>'submittedBy' = $1::text
              and ca.charity_id is not null
              and ca.charity_id not in (select charity_id from explicit)
         ),
         combined as (
           select charity_id, role from explicit
           union all
           select charity_id, role from legacy
         )
         select ch.id, ch.name, ch.country, ch.status,
                (ch.status = 'approved') as verified,
                ch.logo_key as "logoKey", ch.hero_key as "heroKey",
                combined.role
           from combined
           join charities ch on ch.id = combined.charity_id
          order by (combined.role = 'owner') desc, ch.name asc`,
        [uid]
      ),
      query<{ id: string; title: string; charityId: string; charityName: string; role: string }>(
        `select c.id, c.title, c.charity_id as "charityId",
                ch.name as "charityName", cm.role
           from charity_members cm
           join campaigns c on c.id = cm.campaign_id
           join charities ch on ch.id = c.charity_id
          where cm.user_id = $1 and cm.scope = 'campaign'
          order by cm.created_at asc`,
        [uid]
      ),
    ]);
    res.json({
      charities: charities.rows.map((c) => ({
        id: c.id,
        name: c.name,
        country: c.country,
        status: c.status,
        verified: c.verified,
        logoUrl: c.logoKey ? mediaUrl(c.logoKey) : null,
        heroUrl: c.heroKey ? mediaUrl(c.heroKey) : null,
        role: c.role,
      })),
      campaigns: campaigns.rows,
    });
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
