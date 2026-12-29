// Create in-app activity notifications on real events (likes, comments, follows,
// mentions, gifts). The notifications table is read back by GET /notifications
// and the header bell's unread count. Keep this the single place that inserts
// activity rows so dedupe + self-skip behave consistently everywhere.
import { query } from "../db.js";

// A notification row targets the recipient (user_id), optionally names the actor
// who caused it, and carries a deep-link `target` the app understands:
//   post:<id> → the post, org:<id> → the org dashboard, none → the actor profile.
export type ActivityType = "like" | "comment" | "follow" | "mention" | "gift";

// Anything that can run a parameterised query: the pool helper `query`, or a
// `(sql, params) => client.query(sql, params)` wrapper inside a transaction.
type Exec = (sql: string, params: unknown[]) => Promise<unknown>;

export type NotifyOpts = {
  userId: string; // recipient
  type: ActivityType;
  actorId?: string | null;
  target?: string | null;
  // When true (default), collapse into any existing UNREAD row of the same
  // (user, type, actor, target) so repeat/toggle events (like → unlike → like,
  // several comments) don't stack. Pass false for one-off money events (gifts),
  // where each occurrence is worth its own row.
  dedupeUnread?: boolean;
};

export async function createNotification(exec: Exec, opts: NotifyOpts): Promise<void> {
  const { userId, type, actorId = null, target = null, dedupeUnread = true } = opts;
  // Never notify someone about their own action.
  if (actorId && actorId === userId) return;

  if (dedupeUnread) {
    await exec(
      `insert into notifications (user_id, type, actor_id, target)
       select $1, $2, $3, $4
        where not exists (
          select 1 from notifications
           where user_id = $1 and type = $2 and read_at is null
             and actor_id is not distinct from $3
             and target is not distinct from $4
        )`,
      [userId, type, actorId, target]
    );
  } else {
    await exec(`insert into notifications (user_id, type, actor_id, target) values ($1, $2, $3, $4)`, [
      userId,
      type,
      actorId,
      target,
    ]);
  }
}

// Convenience wrapper for callers not already inside a transaction.
export function notify(opts: NotifyOpts): Promise<void> {
  return createNotification((sql, params) => query(sql, params), opts);
}
