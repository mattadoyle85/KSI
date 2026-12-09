// Postgres access. A single pooled connection shared across the app. `query`
// is a thin typed wrapper; `tx` runs a function inside a transaction.
import pg from "pg";
import { env } from "./env.js";

// Render Postgres requires TLS; local dev usually does not. Enable SSL when the
// URL isn't obviously local.
const isLocal = /localhost|127\.0\.0\.1/.test(env.databaseUrl);

export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  ssl: isLocal ? undefined : { rejectUnauthorized: false },
  max: 10,
});

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<pg.QueryResult<T>> {
  return pool.query<T>(text, params as any[]);
}

/** Run `fn` inside a transaction; commit on success, rollback on throw. */
export async function tx<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
