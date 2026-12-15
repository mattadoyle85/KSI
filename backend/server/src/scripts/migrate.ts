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
}

main()
  .catch((e) => {
    console.error("[migrate] failed:", e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
