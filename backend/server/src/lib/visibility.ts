// Who may see or contact whom. One place for the rules, so a block means the
// same thing in every route and in the realtime layer.
import { query } from "../db.js";

/** SQL: neither of these two user ids has blocked the other. */
export function notBlocked(a: string, b: string): string {
  return `not exists (select 1 from blocks bl
                       where (bl.blocker_id = ${a} and bl.blocked_id = ${b})
                          or (bl.blocker_id = ${b} and bl.blocked_id = ${a}))`;
}

/** SQL: user `u` is not suspended and neither side has blocked the other ($1 = viewer). */
export const USER_VISIBLE = `u.status <> 'suspended' and ${notBlocked("$1", "u.id")}`;

/** Everyone this user has blocked, or who has blocked them. */
export async function blockedWith(userId: string): Promise<Set<string>> {
  const r = await query<{ id: string }>(
    `select blocked_id as id from blocks where blocker_id = $1
     union
     select blocker_id as id from blocks where blocked_id = $1`,
    [userId]
  );
  return new Set(r.rows.map((row) => row.id));
}
