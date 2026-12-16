// Campaign reads used by the app's giving screens.
import { Router } from "express";
import { query } from "../db.js";
import { asyncHandler, HttpError } from "../http.js";

export const campaignsRouter = Router();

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
           'id', ch.id, 'name', ch.name, 'verified', (ch.status = 'approved')
         ) as charity
    from campaigns c
    join charities ch on ch.id = c.charity_id`;

// GET /campaigns — active campaigns, newest first.
campaignsRouter.get(
  "/campaigns",
  asyncHandler(async (_req, res) => {
    const r = await query(`${CAMPAIGN_SELECT} where c.status = 'active' order by c.created_at desc limit 100`);
    res.json(r.rows);
  })
);

// GET /campaigns/:id — one campaign with its charity.
campaignsRouter.get(
  "/campaigns/:id",
  asyncHandler(async (req, res) => {
    const r = await query(`${CAMPAIGN_SELECT} where c.id = $1`, [req.params.id]);
    if (!r.rowCount) throw new HttpError(404, "campaign not found");
    res.json(r.rows[0]);
  })
);
