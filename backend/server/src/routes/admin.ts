// Admin + moderation surface (role-gated). This is the real, Postgres-backed
// version of what backend/mock served from memory and what the admin console
// could point at once this backend is live.
import { Router } from "express";
import { query, tx } from "../db.js";
import {
  requireAuth,
  requireAdmin,
  requireAdminAccount,
  requireFullAdmin,
  requireLiveSession,
  baseHandle,
  SECOND_FACTOR_REQUIRED,
} from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { env } from "../env.js";
import {
  setPasswordForEmail,
  createUserWithPassword,
  isListedAdmin,
  loginUidForEmail,
  removeSecondFactors,
  revokeSessions,
} from "../firebase.js";
import { startCharityOnboarding } from "../lib/connectOnboarding.js";
import { sendEmail, charityApprovedEmail, secondStepResetEmail } from "../lib/email.js";
import { mediaUrl, newStorageKey, signedUploadUrl, IMAGE_CONTENT_TYPES } from "../storage.js";

export const adminRouter = Router();

// GET /admin/second-step — where this sign-in stands on two-step sign-in. Ahead
// of the gate below on purpose: an admin refused there for want of a second
// factor still needs to read this.
adminRouter.get("/admin/second-step", requireAuth, requireAdminAccount, (req, res) => {
  const active = req.secondFactor === true;
  res.json({
    required: env.adminSecondStepRequired,
    active,
    canReset: active && req.founderEmail !== undefined,
  });
});

// Gate by path: this router is mounted at the root, so a bare use() would also
// apply to every router mounted after it and lock ordinary users out. Any admin
// route added outside these prefixes needs its own entry here.
adminRouter.use(["/admin", "/withdrawals/admin"], requireAuth, requireAdmin);

// GET /admin/overview — platform counts for the dashboard.
adminRouter.get(
  "/admin/overview",
  asyncHandler(async (_req, res) => {
    const [users, orgs, posts, donations] = await Promise.all([
      query<{ n: string }>(`select count(*)::text as n from users`),
      query<{ status: string; n: string }>(`select status, count(*)::text as n from charities group by status`),
      query<{ n: string }>(`select count(*)::text as n from posts`),
      query<{ raised: string | null }>(
        `select coalesce(sum(amount_cents),0)::text as raised from donations where status = 'succeeded'`
      ),
    ]);
    const orgCounts: Record<string, number> = { approved: 0, pending: 0, rejected: 0 };
    for (const row of orgs.rows) orgCounts[row.status] = Number(row.n);
    res.json({
      users: Number(users.rows[0]!.n),
      organizations: orgCounts,
      posts: Number(posts.rows[0]!.n),
      raisedCents: Number(donations.rows[0]!.raised ?? 0),
    });
  })
);

// GET /admin/users
adminRouter.get(
  "/admin/users",
  asyncHandler(async (_req, res) => {
    const r = await query<{ avatar_key: string | null } & Record<string, unknown>>(
      `select u.id, u.name, u.handle, u.email, u.role, u.status, u.verified,
              u.avatar_key, u.created_at as joined,
              (select count(*) from posts p where p.author_id = u.id)::int as posts
         from users u order by u.created_at desc limit 500`
    );
    // Expose a resolved avatar URL (never the raw storage key), matching how
    // posts/orgs return media. The console falls back to initials when null.
    res.json({
      users: r.rows.map((row) => {
        const { avatar_key, ...rest } = row;
        return { ...rest, avatarUrl: avatar_key ? mediaUrl(avatar_key) : null };
      }),
    });
  })
);

// POST /admin/users — provision a login for someone else (e.g. a charity owner)
// from the console: create a brand-new Firebase account with a password, plus a
// matching Postgres users row so they can sign in at once and show in the list.
// Refuses an email that already exists (409) so it can never seize/overwrite an
// existing account's password — that's why it's a separate route from
// /admin/set-password (which is admin-only and does update existing logins).
adminRouter.post(
  "/admin/users",
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    const name = String(req.body?.name ?? "").trim();
    const role = String(req.body?.role ?? "user");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, "a valid email is required");
    if (password.length < 8) throw new HttpError(400, "password must be at least 8 characters");
    if (!name) throw new HttpError(400, "name required");
    if (!["user", "charity_admin", "moderator"].includes(role)) {
      throw new HttpError(400, "role must be user, charity_admin or moderator");
    }
    // The creator holds the new login's password, so only a full admin may make one
    // for a founder address.
    const isFullAdmin = req.user!.role === "admin";
    if (env.adminEmails.includes(email) && !isFullAdmin) {
      throw new HttpError(403, "full admin access required");
    }

    // Create the Firebase login first; a taken email throws before we write any
    // Postgres row, so there's nothing to roll back.
    let uid: string;
    try {
      // Unverified when a moderator makes it: a verified login for an address on the
      // Firestore /admins list would open the console. Nothing in the app needs it.
      uid = await createUserWithPassword(email, password, name, isFullAdmin);
    } catch (e: any) {
      if (e?.code === "auth/email-already-exists") {
        throw new HttpError(409, "an account with that email already exists");
      }
      if (e?.code === "auth/invalid-password") throw new HttpError(400, "that password is too weak");
      if (e?.code === "auth/invalid-email") throw new HttpError(400, "that email is invalid");
      throw e;
    }

    // Mirror the first-sign-in upsert (auth.ts) so the new user appears in the
    // console immediately; retry once on a handle collision.
    for (let attempt = 0; attempt < 2; attempt++) {
      const handle = baseHandle(email, name, uid) + (attempt === 0 ? "" : Math.floor(Math.random() * 10000).toString());
      try {
        const r = await query(
          `insert into users (firebase_uid, handle, name, email, role, verified)
             values ($1, $2, $3, $4, $5, true)
           returning id, name, handle, email, role, status, verified,
                     created_at as joined, 0 as posts`,
          [uid, handle, name, email, role]
        );
        return res.status(201).json({ user: r.rows[0] });
      } catch (e: any) {
        // 23505 on the handle → retry with a suffix; on email → the login exists
        // in Firebase but a Postgres row for this email is already present.
        if (e?.code === "23505" && String(e?.constraint ?? "").includes("handle") && attempt === 0) continue;
        if (e?.code === "23505") throw new HttpError(409, "a user with that email already exists");
        throw e;
      }
    }
    throw new HttpError(500, "could not create the user");
  })
);

// POST /admin/users/:id/status — suspend or reactivate a user. Suspension is
// enforced in requireAuth (a suspended user gets 403 on every authenticated
// call) and they're filtered out of discover/feeds, so this is the full switch.
// Admins can't be suspended, to avoid locking the console out, and only a full
// admin can suspend a founder address that hasn't been promoted yet.
adminRouter.post(
  "/admin/users/:id/status",
  asyncHandler(async (req, res) => {
    const status = String(req.body?.status ?? "");
    if (!["active", "suspended"].includes(status)) {
      throw new HttpError(400, "status must be active or suspended");
    }
    const r = await query(
      `update users set status = $1
        where id = $2
          and ($1 <> 'suspended'
               or (role <> 'admin'
                   and ($3::boolean or lower(coalesce(email, '')) <> all($4::text[]))))
        returning id, status`,
      [status, req.params.id, req.user!.role === "admin", env.adminEmails]
    );
    if (!r.rowCount) {
      // Refused or missing: look only to say which.
      const target = await query<{ role: string }>(`select role from users where id = $1`, [req.params.id]);
      if (!target.rowCount) throw new HttpError(404, "user not found");
      throw new HttpError(
        403,
        target.rows[0]!.role === "admin" ? "an admin account can't be suspended" : "full admin access required"
      );
    }
    res.json(r.rows[0]);
  })
);

// GET /admin/organizations
adminRouter.get(
  "/admin/organizations",
  asyncHandler(async (_req, res) => {
    const r = await query(
      `select ch.id, ch.name, ch.country, ch.type, ch.status,
              ch.stripe_account_id as "stripeAccountId",
              ch.charges_enabled as "chargesEnabled",
              ch.payouts_enabled as "payoutsEnabled",
              ch.logo_key as "logoKey", ch.hero_key as "heroKey",
              ch.created_at as "appliedAt",
              (select count(*) from campaigns c where c.charity_id = ch.id)::int as campaigns,
              coalesce((
                select sum(d.amount_cents) from donations d
                  join campaigns c on c.id = d.campaign_id
                 where c.charity_id = ch.id and d.status = 'succeeded'
              ), 0)::bigint as "raisedCents"
         from charities ch order by ch.created_at desc limit 500`
    );
    res.json({
      organizations: r.rows.map((o: any) => ({
        ...o,
        logoUrl: o.logoKey ? mediaUrl(o.logoKey) : null,
        heroUrl: o.heroKey ? mediaUrl(o.heroKey) : null,
      })),
    });
  })
);

// POST /admin/organizations/:id/image-upload-url — mint a short-lived signed URL
// the console PUTs an org logo/hero image straight to the bucket. Body:
// { contentType }. The caller then PUTs the bytes and calls .../image to attach.
adminRouter.post(
  "/admin/organizations/:id/image-upload-url",
  asyncHandler(async (req, res) => {
    const contentType = String(req.body?.contentType ?? "");
    if (!IMAGE_CONTENT_TYPES.has(contentType)) throw new HttpError(400, "unsupported or missing image contentType");
    const key = newStorageKey(req.params.id, contentType);
    const uploadUrl = await signedUploadUrl(key, contentType);
    res.json({
      storageKey: key,
      uploadUrl,
      method: "PUT",
      headers: { "Content-Type": contentType },
      url: mediaUrl(key),
      expiresInSec: 900,
    });
  })
);

// POST /admin/organizations/:id/image — attach an uploaded logo or hero image to
// the org. Body: { kind: 'logo' | 'hero', storageKey }. Pass storageKey null to
// clear the image.
adminRouter.post(
  "/admin/organizations/:id/image",
  asyncHandler(async (req, res) => {
    const kind = String(req.body?.kind ?? "");
    if (kind !== "logo" && kind !== "hero") throw new HttpError(400, "kind must be 'logo' or 'hero'");
    const raw = req.body?.storageKey;
    const storageKey = raw == null || raw === "" ? null : String(raw);
    const column = kind === "logo" ? "logo_key" : "hero_key";
    const r = await query<{ id: string; logoKey: string | null; heroKey: string | null }>(
      `update charities set ${column} = $2 where id = $1
       returning id, logo_key as "logoKey", hero_key as "heroKey"`,
      [req.params.id, storageKey]
    );
    if (!r.rowCount) throw new HttpError(404, "organization not found");
    const o = r.rows[0];
    res.json({
      id: o.id,
      logoUrl: o.logoKey ? mediaUrl(o.logoKey) : null,
      heroUrl: o.heroKey ? mediaUrl(o.heroKey) : null,
    });
  })
);

// GET /admin/posts — with author + open report count.
adminRouter.get(
  "/admin/posts",
  asyncHandler(async (_req, res) => {
    const r = await query<{
      id: string; caption: string | null; createdAt: string;
      likes: number; comments: number; author: string | null; handle: string | null;
      reports: number; mediaType: "image" | "video" | null; mediaKey: string | null;
      boosted: boolean;
    }>(
      `select p.id, p.caption, p.created_at as "createdAt",
              p.like_count as likes, p.comment_count as comments,
              u.name as author, u.handle,
              (p.boosted_at is not null) as boosted,
              fm.type as "mediaType", fm.storage_key as "mediaKey",
              (select count(*) from reports r
                 where r.target_type = 'post' and r.target_id = p.id and r.status = 'open')::int as reports
         from posts p
         join users u on u.id = p.author_id
         left join lateral (
           select m.type, m.storage_key
             from post_media pm join media m on m.id = pm.media_id
            where pm.post_id = p.id
            order by pm.ordinal
            limit 1
         ) fm on true
        order by p.created_at desc limit 500`
    );
    res.json({
      posts: r.rows.map((p) => ({
        id: p.id,
        caption: p.caption,
        createdAt: p.createdAt,
        likes: p.likes,
        comments: p.comments,
        author: p.author,
        handle: p.handle,
        reports: p.reports,
        imageUrl: p.mediaKey ? mediaUrl(p.mediaKey) : null,
        mediaType: p.mediaType,
        boosted: p.boosted,
      })),
    });
  })
);

// POST /admin/posts/:id/boost — boost (resurface in everyone's feed) or unboost
// a post. Body { boosted: boolean }, defaulting to true. Boosting stamps
// boosted_at = now(), so the feed re-sorts the post to the top; unboosting clears
// it and the post falls back to its original position.
adminRouter.post(
  "/admin/posts/:id/boost",
  asyncHandler(async (req, res) => {
    const boosted = req.body?.boosted !== false;
    const r = await query<{ id: string }>(
      `update posts set boosted_at = case when $2 then now() else null end
         where id = $1 returning id`,
      [req.params.id, boosted]
    );
    if (!r.rowCount) throw new HttpError(404, "post not found");
    res.json({ id: r.rows[0].id, boosted });
  })
);

// GET /admin/streams — live monitoring. Currently-live (and starting) streams
// first with their live viewer count, then recently-ended ones for context.
adminRouter.get(
  "/admin/streams",
  asyncHandler(async (_req, res) => {
    const r = await query<{
      id: string; title: string; status: string; startedAt: string; endedAt: string | null;
      hostName: string | null; hostHandle: string | null; viewers: number;
    }>(
      `select s.id, s.title, s.status,
              s.started_at as "startedAt", s.ended_at as "endedAt",
              u.name as "hostName", u.handle as "hostHandle",
              (select count(*) from stream_viewers v
                 where v.stream_id = s.id and v.last_seen > now() - interval '20 seconds')::int as viewers
         from streams s join users u on u.id = s.host_id
        where s.status in ('starting','live') or s.started_at > now() - interval '7 days'
        order by (s.status = 'live') desc, (s.status = 'starting') desc, s.started_at desc
        limit 200`
    );
    res.json({ streams: r.rows });
  })
);

// GET /admin/campaigns — every campaign with its charity, newest first. Amounts
// stay in cents (bigint → string over the wire; the console converts). This is
// the campaign visibility the admin console was missing.
adminRouter.get(
  "/admin/campaigns",
  asyncHandler(async (_req, res) => {
    const r = await query(
      `select c.id, c.title, c.charity_id as "charityId", ch.name as "charityName",
              c.goal_cents as "goalCents", c.raised_cents as "raisedCents",
              c.currency, c.status, c.is_primary as "isPrimary", c.created_at as "createdAt"
         from campaigns c join charities ch on ch.id = c.charity_id
        order by c.created_at desc limit 500`
    );
    res.json({ campaigns: r.rows });
  })
);

// POST /admin/organizations — create an organization (charity) from the console.
// Admin-created orgs default to 'approved' (trusted). Shape matches a row of
// GET /admin/organizations so the list can prepend it without a refetch.
adminRouter.post(
  "/admin/organizations",
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name ?? "").trim();
    if (!name) throw new HttpError(400, "name required");
    const country = req.body?.country ? String(req.body.country).trim() : null;
    const type = req.body?.type ? String(req.body.type).trim() : null;
    const status = String(req.body?.status ?? "approved");
    if (!["approved", "pending", "rejected"].includes(status)) {
      throw new HttpError(400, "status must be approved, pending or rejected");
    }
    const r = await query(
      `insert into charities (name, country, type, status, verified_at)
         values ($1, $2, $3, $4, case when $4 = 'approved' then now() else null end)
       returning id, name, country, type, status,
                 stripe_account_id as "stripeAccountId",
                 charges_enabled as "chargesEnabled",
                 payouts_enabled as "payoutsEnabled",
                 created_at as "appliedAt"`,
      [name, country, type, status]
    );
    res.status(201).json({ ...r.rows[0], campaigns: 0, raisedCents: 0 });
  })
);

// POST /admin/campaigns — create a campaign under a charity.
adminRouter.post(
  "/admin/campaigns",
  asyncHandler(async (req, res) => {
    const charityId = String(req.body?.charityId ?? "").trim();
    const title = String(req.body?.title ?? "").trim();
    const goalCents = Number(req.body?.goalCents);
    if (!charityId) throw new HttpError(400, "charityId required");
    if (!title) throw new HttpError(400, "title required");
    if (!Number.isFinite(goalCents) || goalCents <= 0) {
      throw new HttpError(400, "goalCents must be a positive number");
    }
    const story = req.body?.story ? String(req.body.story) : null;
    const currency = String(req.body?.currency ?? "USD");
    try {
      const r = await query(
        `insert into campaigns (charity_id, title, story, goal_cents, currency, status)
           values ($1, $2, $3, $4, $5, 'active')
         returning id, charity_id as "charityId", title,
                   goal_cents as "goalCents", raised_cents as "raisedCents",
                   currency, status, is_primary as "isPrimary", created_at as "createdAt"`,
        [charityId, title, story, Math.round(goalCents), currency]
      );
      res.status(201).json(r.rows[0]);
    } catch (e: any) {
      // Unknown charity → foreign-key violation; surface as a clean 404.
      if (e?.code === "23503") throw new HttpError(404, "charity not found");
      throw e;
    }
  })
);

// POST /admin/campaigns/:id — edit a campaign: change the goal, pre-set how much
// has already been raised (a baseline that donations add to), rename, update the
// story, currency or status. Only the fields provided in the body are changed.
adminRouter.post(
  "/admin/campaigns/:id",
  asyncHandler(async (req, res) => {
    const b = req.body ?? {};
    const sets: string[] = [];
    const vals: unknown[] = [];
    let i = 1;
    if (b.title !== undefined) {
      const t = String(b.title).trim();
      if (!t) throw new HttpError(400, "title can't be empty");
      sets.push(`title = $${i++}`);
      vals.push(t);
    }
    if (b.story !== undefined) {
      sets.push(`story = $${i++}`);
      vals.push(b.story ? String(b.story) : null);
    }
    if (b.goalCents !== undefined) {
      const g = Number(b.goalCents);
      if (!Number.isFinite(g) || g <= 0) throw new HttpError(400, "goalCents must be a positive number");
      sets.push(`goal_cents = $${i++}`);
      vals.push(Math.round(g));
    }
    if (b.raisedCents !== undefined) {
      const rc = Number(b.raisedCents);
      if (!Number.isFinite(rc) || rc < 0) throw new HttpError(400, "raisedCents must be 0 or more");
      sets.push(`raised_cents = $${i++}`);
      vals.push(Math.round(rc));
    }
    if (b.currency !== undefined) {
      sets.push(`currency = $${i++}`);
      vals.push(String(b.currency));
    }
    if (b.status !== undefined) {
      const s = String(b.status);
      if (!["active", "paused", "ended"].includes(s)) {
        throw new HttpError(400, "status must be active, paused or ended");
      }
      sets.push(`status = $${i++}`);
      vals.push(s);
    }
    if (!sets.length) throw new HttpError(400, "nothing to update");
    vals.push(req.params.id);
    const r = await query(
      `update campaigns set ${sets.join(", ")} where id = $${i}
       returning id, charity_id as "charityId", title,
                 goal_cents as "goalCents", raised_cents as "raisedCents",
                 currency, status, is_primary as "isPrimary", created_at as "createdAt"`,
      vals
    );
    if (!r.rowCount) throw new HttpError(404, "campaign not found");
    res.json(r.rows[0]);
  })
);

// POST /admin/campaigns/:id/primary — mark this campaign as its charity's MAIN
// campaign (the default Give target). One primary per charity, so clear the flag
// on the charity's other campaigns first, in a single transaction. Returns the
// updated campaign in the same shape as the edit endpoint (plus isPrimary).
adminRouter.post(
  "/admin/campaigns/:id/primary",
  asyncHandler(async (req, res) => {
    const row = await tx(async (client) => {
      const found = await client.query<{ charity_id: string }>(
        `select charity_id from campaigns where id = $1`,
        [req.params.id]
      );
      if (!found.rowCount) return null;
      const charityId = found.rows[0]!.charity_id;
      // Clear any existing primary for this charity, then set the new one. Doing
      // the clear first keeps the campaigns_one_primary partial unique index happy.
      await client.query(
        `update campaigns set is_primary = false where charity_id = $1 and is_primary`,
        [charityId]
      );
      const updated = await client.query(
        `update campaigns set is_primary = true where id = $1
         returning id, charity_id as "charityId", title,
                   goal_cents as "goalCents", raised_cents as "raisedCents",
                   currency, status, is_primary as "isPrimary", created_at as "createdAt"`,
        [req.params.id]
      );
      return updated.rows[0];
    });
    if (!row) throw new HttpError(404, "campaign not found");
    res.json(row);
  })
);

// GET /admin/organizations/:id/application — the submitted application payload
// (mission, taxId, address, contact, website, orgType, country) + the private
// registration document key, so a reviewer can judge before approving. Returns
// the most recent application for the charity.
adminRouter.get(
  "/admin/organizations/:id/application",
  asyncHandler(async (req, res) => {
    const r = await query<{ id: string; payload: Record<string, unknown>; documentKey: string | null; submittedAt: string }>(
      `select id, payload, document_key as "documentKey", created_at as "submittedAt"
         from charity_applications
        where charity_id = $1
        order by created_at desc
        limit 1`,
      [req.params.id]
    );
    if (!r.rowCount) {
      // Admin-created orgs have no application row; say so cleanly rather than 404.
      return res.json({ application: null });
    }
    res.json({ application: r.rows[0] });
  })
);

// Additive side effects of approval: tell the charity's owner(s) they're
// approved (in-app notification) and email them the one-time Stripe onboarding
// link. Best-effort and self-contained — the caller runs this only after the
// approval + Stripe account/link already succeeded, and swallows any failure so
// a notification/email problem never fails the approval itself. Reuses the link
// that startCharityOnboarding already minted; it does NOT create a second one.
async function notifyAndEmailApprovedOwner(
  charity: { id: string; name: string },
  contactEmail: string | null,
  onboardingUrl: string
): Promise<void> {
  // The money-path owners of this charity. They get the in-app notification.
  const owners = await query<{ id: string; email: string | null }>(
    `select u.id, u.email
       from charity_members m
       join users u on u.id = m.user_id
      where m.charity_id = $1 and m.role = 'owner' and m.scope = 'charity'`,
    [charity.id]
  );

  // In-app notification → each owner, deep-linked to the org dashboard. Guarded
  // so pressing Approve twice doesn't stack duplicate unread rows.
  const target = `org:${charity.id}`;
  for (const owner of owners.rows) {
    await query(
      `insert into notifications (user_id, type, target)
       select $1, 'charity_approved', $2
        where not exists (
          select 1 from notifications
           where user_id = $1 and type = 'charity_approved'
             and target = $2 and read_at is null
        )`,
      [owner.id, target]
    );
  }

  // Email → the application contact email and the owners' emails, deduped. The
  // module no-ops safely when email isn't configured yet.
  const recipients = Array.from(
    new Set(
      [contactEmail, ...owners.rows.map((o) => o.email)]
        .map((e) => (e ?? "").trim().toLowerCase())
        .filter(Boolean)
    )
  );
  if (recipients.length) {
    const { subject, html, text } = charityApprovedEmail({
      charityName: charity.name,
      onboardingUrl,
      dashboardUrl: `${env.appWebUrl}/organisations/dashboard`,
    });
    for (const to of recipients) {
      await sendEmail({ to, subject, html, text });
    }
  }
}

// POST /admin/organizations/:id/approve — mark the charity approved and, since
// approval is what unlocks taking money, kick off Stripe Connect: create the
// connected account (if missing) and mint an onboarding link to hand back so the
// console can share it with the org. If Stripe is unreachable/misconfigured the
// approval still succeeds and onboardingUrl is null (the org can retry from its
// dashboard once Stripe is set up).
adminRouter.post(
  "/admin/organizations/:id/approve",
  asyncHandler(async (req, res) => {
    const r = await query<{
      id: string;
      name: string;
      country: string | null;
      status: string;
      stripe_account_id: string | null;
    }>(
      `update charities set status = 'approved', verified_at = coalesce(verified_at, now())
         where id = $1
       returning id, name, country, status, stripe_account_id`,
      [req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "charity not found");
    const charity = r.rows[0]!;

    // Prefill the Stripe account with a contact email. Use the application's email
    // when the org applied through the app; fall back to the approving admin's email
    // for console-created orgs that have no application on file. Stripe refuses to
    // create a transfers-capable connected account without a contact email.
    const appEmail = await query<{ email: string | null }>(
      `select payload->>'email' as email from charity_applications
        where charity_id = $1 order by created_at desc limit 1`,
      [charity.id]
    );
    const contactEmail = appEmail.rows[0]?.email || req.user?.email || null;

    let onboardingUrl: string | null = null;
    let stripeAccountId: string | null = charity.stripe_account_id;
    let onboardingError: string | null = null;
    try {
      const result = await startCharityOnboarding(charity, contactEmail);
      onboardingUrl = result.url;
      stripeAccountId = result.accountId;
    } catch (e: any) {
      onboardingError = e?.message ? String(e.message) : "stripe onboarding unavailable";
    }

    // Additive: now that approval + the Stripe link succeeded, notify and email
    // the owner so they actually learn they're approved and get the link (the
    // app's apply screen promises "we'll write to <email>"). Best-effort: never
    // let this fail the approval, which is already committed above.
    if (onboardingUrl) {
      try {
        await notifyAndEmailApprovedOwner(charity, contactEmail, onboardingUrl);
      } catch (e) {
        console.error(`[approve] notify/email failed for charity ${charity.id}:`, e);
      }
    }

    res.json({
      id: charity.id,
      status: charity.status,
      stripeAccountId,
      onboardingUrl,
      onboardingError,
    });
  })
);

// POST /admin/organizations/:id/reject
adminRouter.post(
  "/admin/organizations/:id/reject",
  asyncHandler(async (req, res) => {
    const r = await query(`update charities set status = 'rejected' where id = $1 returning id, status`, [
      req.params.id,
    ]);
    if (!r.rowCount) throw new HttpError(404, "charity not found");
    res.json(r.rows[0]);
  })
);

// GET /admin/organizations/:id/members — users linked to this org and their
// role (owner controls the money path; member manages content only). Owners first.
adminRouter.get(
  "/admin/organizations/:id/members",
  asyncHandler(async (req, res) => {
    const r = await query(
      `select u.id, u.name, u.handle, u.email,
              u.role as "userRole", u.status,
              m.role as "membershipRole", m.created_at as "linkedAt"
         from charity_members m
         join users u on u.id = m.user_id
        where m.charity_id = $1 and m.scope = 'charity'
        order by (m.role = 'owner') desc, m.created_at asc`,
      [req.params.id]
    );
    res.json({ members: r.rows });
  })
);

// POST /admin/organizations/:id/members  { userId, role } — link a user to the
// org or change their role (owner = money path, admin = content, supporter =
// connected only). Upserts the charity-scope membership.
adminRouter.post(
  "/admin/organizations/:id/members",
  asyncHandler(async (req, res) => {
    const charityId = req.params.id;
    const userId = String(req.body?.userId ?? "").trim();
    const role = String(req.body?.role ?? "").trim();
    if (!userId) throw new HttpError(400, "userId required");
    if (role !== "owner" && role !== "admin" && role !== "supporter") {
      throw new HttpError(400, "role must be 'owner', 'admin' or 'supporter'");
    }
    const [org, usr] = await Promise.all([
      query(`select 1 from charities where id = $1`, [charityId]),
      query(`select 1 from users where id = $1`, [userId]),
    ]);
    if (!org.rowCount) throw new HttpError(404, "organization not found");
    if (!usr.rowCount) throw new HttpError(404, "user not found");

    // Demoting the org's sole owner to admin or supporter would strand its money
    // path, so refuse it — the symmetric guard to the last-owner check on DELETE.
    if (role !== "owner") {
      const cur = await query<{ role: string }>(
        `select role from charity_members where charity_id = $1 and user_id = $2 and scope = 'charity'`,
        [charityId, userId]
      );
      if (cur.rows[0]?.role === "owner") {
        const owners = await query<{ n: string }>(
          `select count(*)::text as n from charity_members where charity_id = $1 and role = 'owner' and scope = 'charity'`,
          [charityId]
        );
        if (Number(owners.rows[0]!.n) <= 1) {
          throw new HttpError(400, "an organization must keep at least one owner — assign another owner first");
        }
      }
    }

    await query(
      `insert into charity_members (charity_id, user_id, role)
         values ($1, $2, $3)
       on conflict (charity_id, user_id) where scope = 'charity' do update set role = excluded.role`,
      [charityId, userId, role]
    );
    const m = await query(
      `select u.id, u.name, u.handle, u.email,
              u.role as "userRole", u.status,
              cm.role as "membershipRole", cm.created_at as "linkedAt"
         from charity_members cm join users u on u.id = cm.user_id
        where cm.charity_id = $1 and cm.user_id = $2 and cm.scope = 'charity'`,
      [charityId, userId]
    );
    res.status(201).json({ member: m.rows[0] });
  })
);

// DELETE /admin/organizations/:id/members/:userId — unlink a user. Refuses to
// remove the last owner, so an org can never be left with nobody to run its
// money path (reassign ownership first).
adminRouter.delete(
  "/admin/organizations/:id/members/:userId",
  asyncHandler(async (req, res) => {
    const { id: charityId, userId } = req.params;
    const target = await query<{ role: string }>(
      `select role from charity_members where charity_id = $1 and user_id = $2 and scope = 'charity'`,
      [charityId, userId]
    );
    if (!target.rowCount) throw new HttpError(404, "this user isn't linked to the organization");
    if (target.rows[0]!.role === "owner") {
      const owners = await query<{ n: string }>(
        `select count(*)::text as n from charity_members where charity_id = $1 and role = 'owner' and scope = 'charity'`,
        [charityId]
      );
      if (Number(owners.rows[0]!.n) <= 1) {
        throw new HttpError(400, "an organization must keep at least one owner — assign another owner first");
      }
    }
    await query(`delete from charity_members where charity_id = $1 and user_id = $2 and scope = 'charity'`, [charityId, userId]);
    res.json({ id: userId, removed: true });
  })
);

// GET /admin/campaigns/:id/members — users linked to this campaign and their
// role (campaign scope is admin = manages the campaign, supporter = connected
// only; there is NO owner at campaign scope). Admins first.
adminRouter.get(
  "/admin/campaigns/:id/members",
  asyncHandler(async (req, res) => {
    const r = await query(
      `select u.id, u.name, u.handle, u.email,
              u.role as "userRole", u.status,
              m.role as "membershipRole", m.created_at as "linkedAt"
         from charity_members m
         join users u on u.id = m.user_id
        where m.campaign_id = $1 and m.scope = 'campaign'
        order by (m.role = 'admin') desc, m.created_at asc`,
      [req.params.id]
    );
    res.json({ members: r.rows });
  })
);

// POST /admin/campaigns/:id/members  { userId, role } — link a user to the
// campaign or change their role (admin = manages the campaign, supporter =
// connected only). No owner at campaign scope. Upserts the campaign-scope
// membership, storing the campaign's parent charity_id alongside it.
adminRouter.post(
  "/admin/campaigns/:id/members",
  asyncHandler(async (req, res) => {
    const campaignId = req.params.id;
    const userId = String(req.body?.userId ?? "").trim();
    const role = String(req.body?.role ?? "").trim();
    if (!userId) throw new HttpError(400, "userId required");
    if (role !== "admin" && role !== "supporter") {
      throw new HttpError(400, "role must be 'admin' or 'supporter'");
    }
    const [camp, usr] = await Promise.all([
      query<{ charity_id: string }>(`select charity_id from campaigns where id = $1`, [campaignId]),
      query(`select 1 from users where id = $1`, [userId]),
    ]);
    if (!camp.rowCount) throw new HttpError(404, "campaign not found");
    if (!usr.rowCount) throw new HttpError(404, "user not found");
    const charityId = camp.rows[0]!.charity_id;

    await query(
      `insert into charity_members (charity_id, user_id, role, scope, campaign_id)
         values ($1, $2, $3, 'campaign', $4)
       on conflict (campaign_id, user_id) where scope = 'campaign' do update set role = excluded.role`,
      [charityId, userId, role, campaignId]
    );
    const m = await query(
      `select u.id, u.name, u.handle, u.email,
              u.role as "userRole", u.status,
              cm.role as "membershipRole", cm.created_at as "linkedAt"
         from charity_members cm join users u on u.id = cm.user_id
        where cm.campaign_id = $1 and cm.user_id = $2 and cm.scope = 'campaign'`,
      [campaignId, userId]
    );
    res.status(201).json({ member: m.rows[0] });
  })
);

// DELETE /admin/campaigns/:id/members/:userId — unlink a user from the campaign.
adminRouter.delete(
  "/admin/campaigns/:id/members/:userId",
  asyncHandler(async (req, res) => {
    const { id: campaignId, userId } = req.params;
    const r = await query(
      `delete from charity_members where campaign_id = $1 and user_id = $2 and scope = 'campaign'`,
      [campaignId, userId]
    );
    if (!r.rowCount) throw new HttpError(404, "this user isn't linked to the campaign");
    res.json({ id: userId, removed: true });
  })
);

// DELETE /admin/posts/:id — remove a post and resolve its reports.
adminRouter.delete(
  "/admin/posts/:id",
  asyncHandler(async (req, res) => {
    await tx(async (client) => {
      await client.query(
        `update reports set status = 'resolved'
           where target_type = 'post' and target_id = $1 and status = 'open'`,
        [req.params.id]
      );
      await client.query(`delete from posts where id = $1`, [req.params.id]);
    });
    res.json({ id: req.params.id, removed: true });
  })
);

// GET /withdrawals/admin/pending — payouts awaiting approval.
adminRouter.get(
  "/withdrawals/admin/pending",
  asyncHandler(async (_req, res) => {
    const r = await query(
      `select w.id, w.charity_id, ch.name as charity_name, w.amount_cents, w.currency, w.created_at
         from withdrawals w join charities ch on ch.id = w.charity_id
        where w.status = 'pending' order by w.created_at asc`
    );
    res.json({ withdrawals: r.rows });
  })
);

// POST /withdrawals/admin/charity/approve  { withdrawalId }
adminRouter.post(
  "/withdrawals/admin/charity/approve",
  asyncHandler(async (req, res) => {
    const id = String(req.body?.withdrawalId ?? "");
    if (!id) throw new HttpError(400, "withdrawalId required");
    const r = await query(
      `update withdrawals set status = 'approved', approved_by = $1
         where id = $2 and status = 'pending' returning id, status`,
      [req.user!.id, id]
    );
    if (!r.rowCount) throw new HttpError(404, "pending withdrawal not found");
    // NOTE: a full build would create a Stripe Transfer/Payout here, then the
    // webhook marks it 'paid'. Left as a follow-up to keep the scaffold safe.
    res.json(r.rows[0]);
  })
);

// POST /admin/set-password  { email, password }
// Set (or provision) an admin's Firebase login password directly — there's no
// password-reset-email flow yet, so an admin sets it here. Restricted to the
// configured admin accounts (ADMIN_EMAILS) so it can't be used to seize ordinary
// user accounts. The account is marked email-verified so it can sign in at once.
// Full admins only: a moderator could otherwise take over a founder's login.
adminRouter.post(
  "/admin/set-password",
  requireFullAdmin,
  asyncHandler(async (req, res) => {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    if (!email) throw new HttpError(400, "email required");
    if (password.length < 8) throw new HttpError(400, "password must be at least 8 characters");
    if (!env.adminEmails.includes(email)) {
      throw new HttpError(403, "passwords can only be set for admin accounts");
    }
    const { created } = await setPasswordForEmail(email, password);
    res.json({ ok: true, email, created });
  })
);

// POST /admin/second-step/reset  { email }
// For an admin who lost their phone: a founder clears their second factor so they
// can set it up again. The founder must have used their own second factor, even
// while ADMIN_SECOND_STEP_REQUIRED is off, or a stolen password could undo it.
adminRouter.post(
  "/admin/second-step/reset",
  requireLiveSession,
  asyncHandler(async (req, res) => {
    const byEmail = req.founderEmail; // from the token: the stored one can be out of date
    if (!byEmail) throw new HttpError(403, "only a founder can reset two-step sign-in");
    if (!req.secondFactor) return res.status(403).json(SECOND_FACTOR_REQUIRED);
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, "a valid email is required");

    const by = req.user!;
    const uid = await loginUidForEmail(email);
    if (uid === by.firebase_uid) {
      throw new HttpError(400, "you can't reset your own two-step sign-in; ask another founder");
    }
    const notFound = new HttpError(404, "no admin account found for that email");
    if (!uid) throw notFound;
    const hasRole =
      env.adminEmails.includes(email) ||
      (
        await query(
          `select 1 from users where firebase_uid = $1 and role in ('admin', 'moderator')`,
          [uid]
        )
      ).rowCount;
    if (!hasRole) {
      // People added on the Admins page may have no role here, only a Firestore entry.
      const listed = await isListedAdmin(email).catch((e: unknown) => {
        console.error("[admin] couldn't read the Firestore admin list:", e);
        throw new HttpError(503, "couldn't check the admin list, so nothing was changed; try again");
      });
      if (!listed) throw notFound;
    }

    await removeSecondFactors(uid);
    // Logged before the next step so the removal is on record even if that fails.
    console.log(
      `[audit] second step reset: ${byEmail} (${by.firebase_uid}) reset ${email} (${uid})`
    );
    await revokeSessions(uid);

    // sendEmail never throws, so a failed email can't fail the reset.
    const sent = await sendEmail({
      to: email,
      ...secondStepResetEmail({ byName: by.name, byEmail }),
    });
    if (!sent.sent) console.warn(`[audit] second step reset email to ${email} not sent: ${sent.reason}`);
    res.json({ ok: true, email });
  })
);
