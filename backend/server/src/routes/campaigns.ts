// Campaign reads used by the app's giving screens.
import { Router } from "express";
import { query } from "../db.js";
import { requireAuth } from "../auth.js";
import { asyncHandler, HttpError } from "../http.js";
import { campaignManageRole } from "../lib/charityMembership.js";
import { mediaUrl } from "../storage.js";

export const campaignsRouter = Router();

// A CAMPAIGN_SELECT row. The charity is a json_build_object, so pg returns it as
// a nested object; only the fields withCharityMedia touches are named here.
type CampaignRow = {
  charity: { logoKey: string | null; heroKey: string | null; [k: string]: unknown };
  [k: string]: unknown;
};

// Turn the charity's stored logo/hero object keys into public URLs, mirroring how
// /charities builds logoUrl/heroUrl. The raw *Key fields are dropped from the
// response. The campaign banner reuses the parent charity's image.
function withCharityMedia<T extends { charity: any }>(row: T): T {
  const { logoKey, heroKey, ...charity } = row.charity ?? {};
  return {
    ...row,
    charity: {
      ...charity,
      logoUrl: logoKey ? mediaUrl(logoKey) : null,
      heroUrl: heroKey ? mediaUrl(heroKey) : null,
    },
  };
}

// The app's giving screens expect whole-currency amounts (the `money()` helper
// treats these as dollars, not cents), a donor count, and days-left — so we
// convert *_cents to units here and derive donors/daysLeft. `::float8` matters:
// node-postgres returns `numeric` as a string, which would break the client.
export const CAMPAIGN_SELECT = `
  select c.id, c.title, c.story,
         (c.goal_cents / 100.0)::float8 as goal,
         (c.raised_cents / 100.0)::float8 as raised,
         c.currency, c.status,
         (select count(distinct d.donor_id)::int
            from donations d
           where d.campaign_id = c.id and d.status = 'succeeded') as donors,
         case when c.ends_at is null then null
              else greatest(0, ceil(extract(epoch from (c.ends_at - now())) / 86400))::int
         end as "daysLeft",
         json_build_object(
           'id', ch.id, 'name', ch.name, 'verified', (ch.status = 'approved'),
           'logoKey', ch.logo_key, 'heroKey', ch.hero_key
         ) as charity
    from campaigns c
    join charities ch on ch.id = c.charity_id`;

// GET /campaigns — active campaigns, newest first.
campaignsRouter.get(
  "/campaigns",
  asyncHandler(async (_req, res) => {
    const r = await query<CampaignRow>(`${CAMPAIGN_SELECT} where c.status = 'active' order by c.created_at desc limit 100`);
    res.json(r.rows.map(withCharityMedia));
  })
);

// GET /campaigns/:id/can-manage — whether the signed-in user may edit this
// campaign. Defined BEFORE /campaigns/:id so "can-manage" isn't read as an id.
campaignsRouter.get(
  "/campaigns/:id/can-manage",
  requireAuth,
  asyncHandler(async (req, res) => {
    const role = await campaignManageRole(req.user!.id, req.params.id);
    res.json({ canManage: role !== null });
  })
);

// PATCH /campaigns/:id — app-facing campaign edit, gated by membership. A
// campaign-scope admin, or an owner/admin of the parent charity, may edit; a
// campaign-scope supporter and unconnected users get 403. Only the public
// content/goal/deadline fields can change here — currency, status, raised and
// any Stripe/payout/bank fields are NEVER editable through this route.
campaignsRouter.patch(
  "/campaigns/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const found = await query<{ id: string }>(`select id from campaigns where id = $1`, [req.params.id]);
    if (!found.rowCount) throw new HttpError(404, "campaign not found");

    const role = await campaignManageRole(req.user!.id, req.params.id);
    if (role === null) throw new HttpError(403, "you don't have permission to manage this campaign");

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
      vals.push(b.story === null ? null : String(b.story));
    }
    if (b.goalCents !== undefined) {
      const g = Number(b.goalCents);
      if (!Number.isInteger(g) || g <= 0) throw new HttpError(400, "goalCents must be a positive whole number");
      sets.push(`goal_cents = $${i++}`);
      vals.push(g);
    } else if (b.goal !== undefined) {
      const g = Number(b.goal);
      if (!Number.isFinite(g) || g <= 0) throw new HttpError(400, "goal must be a positive amount");
      sets.push(`goal_cents = $${i++}`);
      vals.push(Math.round(g * 100));
    }
    if (b.endsAt !== undefined) {
      if (b.endsAt === null) {
        sets.push(`ends_at = $${i++}`);
        vals.push(null);
      } else {
        const d = new Date(String(b.endsAt));
        if (Number.isNaN(d.getTime())) throw new HttpError(400, "endsAt must be an ISO date or null");
        sets.push(`ends_at = $${i++}`);
        vals.push(d.toISOString());
      }
    }
    if (!sets.length) throw new HttpError(400, "nothing to update");

    vals.push(req.params.id);
    await query(`update campaigns set ${sets.join(", ")} where id = $${i}`, vals);
    const r = await query<CampaignRow>(`${CAMPAIGN_SELECT} where c.id = $1`, [req.params.id]);
    res.json(withCharityMedia(r.rows[0]));
  })
);

// GET /campaigns/:id — one campaign with its charity.
campaignsRouter.get(
  "/campaigns/:id",
  asyncHandler(async (req, res) => {
    const r = await query<CampaignRow>(`${CAMPAIGN_SELECT} where c.id = $1`, [req.params.id]);
    if (!r.rowCount) throw new HttpError(404, "campaign not found");
    res.json(withCharityMedia(r.rows[0]));
  })
);
