// Campaign reads used by the app's giving screens.
import { Router } from "express";
import { query } from "../db.js";
import { asyncHandler, HttpError } from "../http.js";

export const campaignsRouter = Router();

const CAMPAIGN_SELECT = `
  select c.id, c.title, c.story, c.goal_cents as goal, c.raised_cents as raised,
         c.currency, c.status, c.ends_at,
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
    res.json({ campaigns: r.rows });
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
