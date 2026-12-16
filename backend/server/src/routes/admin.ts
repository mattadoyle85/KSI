// Admin + moderation surface (role-gated). This is the real, Postgres-backed
// version of what backend/mock served from memory and what the admin console
// could point at once this backend is live.
import { Router } from "express";
import { query, tx } from "../db.js";
import { requireAuth, requireAdmin } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { env } from "../env.js";
import { setPasswordForEmail } from "../firebase.js";

export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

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
    const r = await query(
      `select u.id, u.name, u.handle, u.email, u.role, u.status, u.verified,
              u.created_at as joined,
              (select count(*) from posts p where p.author_id = u.id)::int as posts
         from users u order by u.created_at desc limit 500`
    );
    res.json({ users: r.rows });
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
              ch.created_at as "appliedAt",
              (select count(*) from campaigns c where c.charity_id = ch.id)::int as campaigns,
              coalesce((
                select sum(d.amount_cents) from donations d
                  join campaigns c on c.id = d.campaign_id
                 where c.charity_id = ch.id and d.status = 'succeeded'
              ), 0)::bigint as "raisedCents"
         from charities ch order by ch.created_at desc limit 500`
    );
    res.json({ organizations: r.rows });
  })
);

// GET /admin/posts — with author + open report count.
adminRouter.get(
  "/admin/posts",
  asyncHandler(async (_req, res) => {
    const r = await query(
      `select p.id, p.caption, p.created_at as "createdAt",
              p.like_count as likes, p.comment_count as comments,
              u.name as author, u.handle,
              (select count(*) from reports r
                 where r.target_type = 'post' and r.target_id = p.id and r.status = 'open')::int as reports
         from posts p join users u on u.id = p.author_id
        order by p.created_at desc limit 500`
    );
    res.json({ posts: r.rows });
  })
);

// POST /admin/organizations/:id/approve
adminRouter.post(
  "/admin/organizations/:id/approve",
  asyncHandler(async (req, res) => {
    const r = await query(
      `update charities set status = 'approved', verified_at = coalesce(verified_at, now())
         where id = $1 returning id, status`,
      [req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "charity not found");
    res.json(r.rows[0]);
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
adminRouter.post(
  "/admin/set-password",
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
