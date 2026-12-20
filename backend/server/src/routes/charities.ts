// Public charity reads + the "apply to become a charity" flow.
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { mediaUrl } from "../storage.js";

export const charitiesRouter = Router();

// GET /charities — public directory of approved charities. The app's charity
// browse screen (useCharities) expects a bare array of { id, name, verified, … }.
charitiesRouter.get(
  "/charities",
  asyncHandler(async (_req, res) => {
    const r = await query<{ logoKey: string | null; heroKey: string | null }>(
      `select id, name, country, status, (status = 'approved') as verified,
              logo_key as "logoKey", hero_key as "heroKey"
         from charities
        where status = 'approved'
        order by name asc`
    );
    res.json(
      r.rows.map((c: any) => ({
        ...c,
        logoUrl: c.logoKey ? mediaUrl(c.logoKey) : null,
        heroUrl: c.heroKey ? mediaUrl(c.heroKey) : null,
      }))
    );
  })
);

// GET /charities/:id — public charity record.
charitiesRouter.get(
  "/charities/:id",
  asyncHandler(async (req, res) => {
    const r = await query<{ logoKey: string | null; heroKey: string | null }>(
      `select id, name, country, type, status,
              charges_enabled as "stripeOnboarded",
              (status = 'approved') as verified,
              logo_key as "logoKey", hero_key as "heroKey"
         from charities where id = $1`,
      [req.params.id]
    );
    if (!r.rowCount) throw new HttpError(404, "charity not found");
    const c = r.rows[0] as any;
    res.json({
      ...c,
      logoUrl: c.logoKey ? mediaUrl(c.logoKey) : null,
      heroUrl: c.heroKey ? mediaUrl(c.heroKey) : null,
    });
  })
);

// POST /charities/apply — create a pending charity + store the application.
charitiesRouter.post(
  "/charities/apply",
  requireAuth,
  asyncHandler(async (req, res) => {
    const name = String(req.body?.name ?? "").trim();
    if (!name) throw new HttpError(400, "name required");
    const country = req.body?.country ? String(req.body.country) : null;
    const type = req.body?.type ? String(req.body.type) : null;

    const charity = await query<{ id: string }>(
      `insert into charities (name, legal_name, country, type, status)
         values ($1, $2, $3, $4, 'pending') returning id`,
      [name, req.body?.legalName ?? null, country, type]
    );
    const charityId = charity.rows[0]!.id;

    await query(
      `insert into charity_applications (charity_id, payload) values ($1, $2)`,
      [charityId, JSON.stringify({ ...req.body, submittedBy: req.user!.id })]
    );

    // Elevate the applicant so they can run onboarding.
    await query(`update users set role = 'charity_admin' where id = $1 and role = 'user'`, [
      req.user!.id,
    ]);

    // Link the applicant as the organization's owner (the money-path role).
    await query(
      `insert into charity_members (charity_id, user_id, role)
         values ($1, $2, 'owner')
       on conflict (charity_id, user_id) where scope = 'charity' do nothing`,
      [charityId, req.user!.id]
    );

    res.status(201).json({ charityId, status: "pending" });
  })
);
