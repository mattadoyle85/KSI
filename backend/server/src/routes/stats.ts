// Public platform stats — the "KSI so far" grid on the About screen. Real
// aggregate counts across charities, campaigns, giving, posts and streams. No
// auth: these are headline totals, not per-user data.
import { Router } from "express";
import { query } from "../db.js";
import { asyncHandler } from "../http.js";

export const statsRouter = Router();

type StatsRow = {
  raised_cents: string | null;
  gifts: string | null;
  donors: string | null;
  verified_orgs: string | null;
  countries: string | null;
  campaigns: string | null;
  broadcasts: string | null;
  live_now: string | null;
  posts: string | null;
};

// GET /stats — one round-trip of scalar aggregates. Counts come back as strings
// from pg (bigint), so coerce to numbers for the client.
statsRouter.get(
  "/stats",
  asyncHandler(async (_req, res) => {
    const r = await query<StatsRow>(
      `select
         (select coalesce(sum(raised_cents), 0) from campaigns)                                   as raised_cents,
         (select count(*) from donations where status = 'succeeded')                              as gifts,
         (select count(distinct donor_id) from donations
            where status = 'succeeded' and donor_id is not null)                                  as donors,
         (select count(*) from charities where status = 'approved')                               as verified_orgs,
         (select count(distinct country) from charities
            where status = 'approved' and country is not null and country <> '')                  as countries,
         (select count(*) from campaigns)                                                         as campaigns,
         (select count(*) from streams)                                                           as broadcasts,
         (select count(*) from streams where status = 'live')                                     as live_now,
         (select count(*) from posts)                                                             as posts`
    );
    const row = r.rows[0];
    const n = (v: string | null) => Number(v ?? 0);
    res.json({
      raisedCents: n(row.raised_cents),
      currency: "USD",
      gifts: n(row.gifts),
      donors: n(row.donors),
      verifiedOrganisations: n(row.verified_orgs),
      countries: n(row.countries),
      campaigns: n(row.campaigns),
      liveBroadcasts: n(row.broadcasts),
      liveNow: n(row.live_now),
      postsShared: n(row.posts),
    });
  })
);
