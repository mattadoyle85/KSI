// Where a Give goes. A connected person's Give button sends to their charity's
// MAIN campaign (Matt's decision, Round 1). The "main" campaign is an explicit
// per-charity flag (campaigns.is_primary) with a sensible fallback, and a user's
// charity is their primary charity-scope membership (or the legacy submittedBy
// link, matching primaryCharityForUser).
import { query } from "../db.js";

/**
 * The campaign id a Give to this charity lands on, or null if the charity has
 * no campaigns. Prefers the explicitly-marked primary campaign, then an active
 * one, then the newest.
 */
export async function mainCampaignForCharity(charityId: string): Promise<string | null> {
  const r = await query<{ id: string }>(
    `select id from campaigns
       where charity_id = $1
       order by is_primary desc, (status = 'active') desc, created_at desc
       limit 1`,
    [charityId]
  );
  return r.rows[0]?.id ?? null;
}

/**
 * Batched give-target resolver for a set of users: user id -> the campaign id a
 * Give on their posts should fund. Only users that resolve to a real campaign
 * are returned, so a missing entry means "no Give button". One round trip
 * regardless of the number of users.
 *
 * Precedence (Round 2): a user tied to a SPECIFIC campaign (a scope='campaign'
 * charity_members row) routes straight to THAT campaign, ahead of everything
 * else. Otherwise the Round-1 behavior is unchanged: resolve the user's charity
 * (an explicit charity-scope membership — owner first, then oldest — else the
 * legacy submittedBy link on their most recent application), then fund that
 * charity's main campaign (primary flag, else active, else newest).
 */
export async function giveTargetsForUsers(userIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!userIds.length) return map;
  const r = await query<{ user_id: string; campaign_id: string }>(
    `
    with ids as (select distinct unnest($1::uuid[]) as user_id),
    explicit_campaign as (
      select distinct on (cm.user_id) cm.user_id, cm.campaign_id
        from charity_members cm
        join ids on ids.user_id = cm.user_id
        join campaigns c on c.id = cm.campaign_id
       where cm.scope = 'campaign' and cm.campaign_id is not null
       order by cm.user_id, (cm.role = 'admin') desc, cm.created_at asc
    ),
    explicit as (
      select distinct on (cm.user_id) cm.user_id, cm.charity_id
        from charity_members cm
        join ids on ids.user_id = cm.user_id
       where cm.scope = 'charity'
       order by cm.user_id, (cm.role = 'owner') desc, cm.created_at asc
    ),
    legacy as (
      select distinct on (ca.payload->>'submittedBy')
             (ca.payload->>'submittedBy')::uuid as user_id, ca.charity_id
        from charity_applications ca
        join ids on ids.user_id::text = ca.payload->>'submittedBy'
       where ca.charity_id is not null
       order by ca.payload->>'submittedBy', ca.created_at desc
    ),
    resolved as (
      select ids.user_id, coalesce(e.charity_id, l.charity_id) as charity_id
        from ids
        left join explicit e on e.user_id = ids.user_id
        left join legacy   l on l.user_id = ids.user_id
    ),
    main as (
      select distinct on (c.charity_id) c.charity_id, c.id as campaign_id
        from campaigns c
        join (select distinct charity_id from resolved where charity_id is not null) r
          on r.charity_id = c.charity_id
       order by c.charity_id, c.is_primary desc, (c.status = 'active') desc, c.created_at desc
    )
    select ids.user_id, coalesce(ec.campaign_id, main.campaign_id) as campaign_id
      from ids
      left join explicit_campaign ec on ec.user_id = ids.user_id
      left join resolved r on r.user_id = ids.user_id
      left join main on main.charity_id = r.charity_id
     where coalesce(ec.campaign_id, main.campaign_id) is not null
    `,
    [userIds]
  );
  for (const row of r.rows) map.set(row.user_id, row.campaign_id);
  return map;
}
