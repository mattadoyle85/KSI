// Public charity reads + the "apply to become a charity" flow.
import { Router } from "express";
import { query, tx } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";

export const charitiesRouter = Router();

// GET /charities — public directory of approved charities. The app's charity
// browse screen (useCharities) expects a bare array of { id, name, verified, … }.
charitiesRouter.get(
  "/charities",
  asyncHandler(async (_req, res) => {
    const r = await query(
      `select id, name, country, status, (status = 'approved') as verified
         from charities
        where status = 'approved'
        order by name asc`
    );
    res.json(r.rows);
  })
);

// GET /charities/:id — public charity record.
charitiesRouter.get(
  "/charities/:id",
  asyncHandler(async (req, res) => {
    const r = await query(
      `select id, name, country, type, status,
              charges_enabled as "stripeOnboarded",
              (status = 'approved') as verified
         from charities where id = $1`,
      [req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "charity not found");
    res.json(r.rows[0]);
  })
);

// POST /charities/apply — create a pending charity + store the application.
// Safe to repeat: an account has at most one application under review, so a
// retry gets that charity back (200) instead of a second one (201). An account
// with an approved charity is refused; a rejected one may apply afresh.
charitiesRouter.post(
  "/charities/apply",
  requireAuth,
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name ?? "").trim();
    if (!name) throw new HttpError(400, "name required");
    const country = req.body?.country ? String(req.body.country) : null;
    const type = req.body?.type ? String(req.body.type) : null;

    const userId = req.user!.id;

    const result = await tx(async (client) => {
      // Lock the applicant's row so simultaneous submits take turns: the second
      // one waits here, then sees the charity the first one committed.
      await client.query(`select id from users where id = $1 for no key update`, [userId]);

      // charity_applications.payload is the only link from a user to a charity
      // (see charityForUser).
      const existing = await client.query<{ id: string; status: string }>(
        `select ch.id, ch.status
           from charity_applications a join charities ch on ch.id = a.charity_id
          where a.payload->>'submittedBy' = $1 and ch.status in ('approved', 'pending')
          order by (ch.status = 'approved') desc, a.created_at desc
          limit 1`,
        [userId]
      );
      const current = existing.rows[0];
      if (current?.status === "approved") {
        throw new HttpError(409, "this account already runs an approved charity");
      }

      // Elevate the applicant so they can run onboarding.
      await client.query(`update users set role = 'charity_admin' where id = $1 and role = 'user'`, [
        userId,
      ]);
      if (current) return { charityId: current.id, created: false };

      const charity = await client.query<{ id: string }>(
        `insert into charities (name, legal_name, country, type, status)
           values ($1, $2, $3, $4, 'pending') returning id`,
        [name, req.body?.legalName ?? null, country, type]
      );
      const charityId = charity.rows[0]!.id;
      await client.query(`insert into charity_applications (charity_id, payload) values ($1, $2)`, [
        charityId,
        JSON.stringify({ ...req.body, submittedBy: userId }),
      ]);
      return { charityId, created: true };
    });

    res.status(result.created ? 201 : 200).json({ charityId: result.charityId, status: "pending" });
  })
);
