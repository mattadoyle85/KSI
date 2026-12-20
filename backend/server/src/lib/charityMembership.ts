import { query } from "../db.js";
import { charityForUser } from "./charityForUser.js";

export type CharityRole = "owner" | "admin" | "supporter";

/**
 * The role a user holds in a specific charity, or null if they aren't linked.
 * Prefers an explicit charity-scope charity_members row; falls back to the
 * legacy link (a user who submitted that charity's application is treated as
 * its owner) so orgs created before the members table keep working.
 */
export async function membershipRole(userId: string, charityId: string): Promise<CharityRole | null> {
  const r = await query<{ role: CharityRole }>(
    `select role from charity_members where charity_id = $1 and user_id = $2 and scope = 'charity'`,
    [charityId, userId]
  );
  if (r.rows[0]) return r.rows[0].role;
  const legacy = await charityForUser(userId);
  return legacy && legacy === charityId ? "owner" : null;
}

/**
 * The single charity a user acts for in the app's org dashboard, with their
 * role. Prefers an explicit charity-scope membership (owner ahead of the rest,
 * oldest first), falling back to the legacy submittedBy link as owner. Null
 * when the user runs no charity.
 */
export async function primaryCharityForUser(
  userId: string
): Promise<{ charityId: string; role: CharityRole } | null> {
  const r = await query<{ charity_id: string; role: CharityRole }>(
    `select charity_id, role from charity_members
       where user_id = $1 and scope = 'charity'
       order by (role = 'owner') desc, created_at asc
       limit 1`,
    [userId]
  );
  if (r.rows[0]) return { charityId: r.rows[0].charity_id, role: r.rows[0].role };
  const legacy = await charityForUser(userId);
  return legacy ? { charityId: legacy, role: "owner" } : null;
}
