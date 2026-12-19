// Apply backend/schema.sql to the configured database. Idempotent: if the core
// tables already exist it does nothing, so it is safe to run on every deploy.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { pool, query } from "../db.js";

const here = dirname(fileURLToPath(import.meta.url));
// src/scripts -> src -> server -> backend/schema.sql
const schemaPath = resolve(here, "../../../schema.sql");

async function main() {
  const already = await query<{ exists: boolean }>(
    `select exists (
       select from information_schema.tables
       where table_schema = 'public' and table_name = 'users'
     ) as exists`
  );
  if (already.rows[0]?.exists) {
    console.log("[migrate] schema already present — skipping full apply");
  } else {
    const sql = readFileSync(schemaPath, "utf8");
    console.log(`[migrate] applying ${schemaPath}`);
    await pool.query(sql);
    console.log("[migrate] done");
  }
  // Idempotent backfills for columns added after the initial schema. Safe to run
  // every deploy, whether the DB is fresh or already migrated.
  await pool.query(`alter table users add column if not exists stripe_customer_id text`);

  // Streams gained a 'starting' status (a stream is created when the host opens
  // the composer and only flips to 'live' once the publisher is connected). Widen
  // the check constraint and move the default. Idempotent across redeploys.
  await pool.query(`alter table streams alter column status set default 'starting'`);
  await pool.query(`alter table streams drop constraint if exists streams_status_check`);
  await pool.query(
    `alter table streams add constraint streams_status_check check (status in ('starting','live','ended'))`
  );

  // Admins can boost a post to resurface it near the top of everyone's feed.
  await pool.query(`alter table posts add column if not exists boosted_at timestamptz`);

  // Organizations gained an icon/logo and a hero/banner image.
  await pool.query(`alter table charities add column if not exists logo_key text`);
  await pool.query(`alter table charities add column if not exists hero_key text`);

  // Per-user notification preferences (Settings → Notifications). A small JSON
  // bag of boolean toggles (went_live, gifts, new_followers, ksi_news); absent
  // keys fall back to on in the client. Idempotent across redeploys.
  await pool.query(`alter table users add column if not exists notif_prefs jsonb not null default '{}'::jsonb`);
}

main()
  .catch((e) => {
    console.error("[migrate] failed:", e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
