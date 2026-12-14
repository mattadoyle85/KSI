import { query } from "../db.js";

/**
 * Resolve the charity a user administers. Until there's a dedicated
 * charity_members table, the link is the application they submitted: the
 * `/charities/apply` flow stamps `payload.submittedBy` with the applicant's id
 * and elevates them to `charity_admin`. Returns the most recent such charity,
 * or null when the user runs no charity.
 */
export async function charityForUser(userId: string): Promise<string | null> {
  const r = await query<{ charity_id: string }>(
    `select charity_id
       from charity_applications
      where payload->>'submittedBy' = $1 and charity_id is not null
      order by created_at desc
      limit 1`,
    [userId]
  );
  return r.rows[0]?.charity_id ?? null;
}
