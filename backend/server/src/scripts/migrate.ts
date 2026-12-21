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

  // A post can be attached to a campaign (shows the donation action in the feed).
  await pool.query(`alter table posts add column if not exists campaign_id uuid`);

  // Topic tags on posts and campaigns, so the Home "Topics" feed can filter to
  // the viewer's chosen topics (users.interests) via array overlap. GIN indexes
  // make the `&&` overlap lookups fast. Idempotent across redeploys.
  await pool.query(`alter table posts add column if not exists tags text[] not null default '{}'::text[]`);
  await pool.query(`alter table campaigns add column if not exists tags text[] not null default '{}'::text[]`);
  await pool.query(`create index if not exists posts_tags_gin on posts using gin (tags)`);
  await pool.query(`create index if not exists campaigns_tags_gin on campaigns using gin (tags)`);

  // Reshares: a user reposts another member's post. Toggled by POST /posts/:id/share
  // and read back as the profile "Reshares" grid. Idempotent across redeploys.
  await pool.query(`create table if not exists reshares (
    user_id    uuid not null references users(id) on delete cascade,
    post_id    uuid not null references posts(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, post_id)
  )`);
  await pool.query(`create index if not exists reshares_user_created on reshares (user_id, created_at desc)`);
  await pool.query(`create index if not exists reshares_post on reshares (post_id)`);

  // Post tags: members tagged in a post (set at create time). Powers the profile
  // "Tagged" grid and a mention notification per tagged user. Idempotent.
  await pool.query(`create table if not exists post_tags (
    post_id    uuid not null references posts(id) on delete cascade,
    user_id    uuid not null references users(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
  )`);
  await pool.query(`create index if not exists post_tags_user_created on post_tags (user_id, created_at desc)`);

  // Charity approval raises an in-app notification to the owner ("you're
  // approved — finish setting up payouts"), deep-linked to the org dashboard via
  // target. Widen the notifications type check to allow it. Idempotent across
  // redeploys; matches the streams_status_check pattern above.
  await pool.query(`alter table notifications drop constraint if exists notifications_type_check`);
  await pool.query(
    `alter table notifications add constraint notifications_type_check
       check (type in ('like','comment','follow','mention','gift','charity_approved'))`
  );

  // A charity's MAIN campaign — the default Give target for its connected
  // people. At most one primary campaign per charity (partial unique index).
  await pool.query(`alter table campaigns add column if not exists is_primary boolean not null default false`);
  await pool.query(`create unique index if not exists campaigns_one_primary on campaigns (charity_id) where is_primary`);

  // Link users to a charity with a role (owner controls the money path; member
  // manages content only). Added 2026-12-20; retires the submittedBy-inference-only link.
  // NOTE: this create-if-not-exists is the OLD 2-role shape; it only runs on an
  // existing DB that predates the table (a fresh DB gets the final shape from
  // schema.sql). The ALTERs below bring an old table up to the final shape:
  //   role → owner|admin|supporter, scope + campaign_id columns, partial unique
  //   indexes instead of the composite PK. Order matters.
  await pool.query(`
    create table if not exists charity_members (
      charity_id uuid not null references charities(id) on delete cascade,
      user_id    uuid not null references users(id) on delete cascade,
      role       text not null check (role in ('owner','member')),
      created_at timestamptz not null default now(),
      primary key (charity_id, user_id)
    )
  `);
  await pool.query(`create index if not exists charity_members_user_idx on charity_members (user_id)`);

  // 1. scope: a membership points at a whole charity (Round 1) or, later, a campaign.
  await pool.query(`alter table charity_members add column if not exists scope text not null default 'charity'`);
  // 2. campaign_id (null for charity scope). Add the column first, then the FK
  //    guarded so a re-run is safe.
  await pool.query(`alter table charity_members add column if not exists campaign_id uuid`);
  await pool.query(`
    do $$ begin
      if not exists (select 1 from pg_constraint where conname = 'charity_members_campaign_id_fkey') then
        alter table charity_members
          add constraint charity_members_campaign_id_fkey
          foreign key (campaign_id) references campaigns(id) on delete cascade;
      end if;
    end $$;
  `);
  // 3. Migrate existing content members: old `member` becomes `admin`.
  await pool.query(`update charity_members set role = 'admin' where role = 'member'`);
  // 4. Widen the role check to the three-way set.
  await pool.query(`alter table charity_members drop constraint if exists charity_members_role_check`);
  await pool.query(
    `alter table charity_members add constraint charity_members_role_check check (role in ('owner','admin','supporter'))`
  );
  // 5. Add the scope check.
  await pool.query(`alter table charity_members drop constraint if exists charity_members_scope_check`);
  await pool.query(
    `alter table charity_members add constraint charity_members_scope_check check (scope in ('charity','campaign'))`
  );
  // 6. Drop the old composite primary key (a plain PK can't express the two
  //    partial-unique rules, and nothing FKs this table).
  await pool.query(`alter table charity_members drop constraint if exists charity_members_pkey`);
  // 7. The two partial unique indexes that replace the PK.
  await pool.query(
    `create unique index if not exists charity_members_charity_user_uq on charity_members (charity_id, user_id) where scope = 'charity'`
  );
  await pool.query(
    `create unique index if not exists charity_members_campaign_user_uq on charity_members (campaign_id, user_id) where scope = 'campaign'`
  );

  // Backfill owners from the legacy link: the applicant who submitted each
  // charity's most recent application (payload.submittedBy) becomes its owner.
  // Idempotent; the regex guards the ::uuid cast against a malformed value.
  // Console-created orgs have no application, so they get no owner here — an
  // admin assigns one from the new Members UI. Runs AFTER the charity-scope
  // partial unique index exists so the on-conflict can infer it.
  await pool.query(`
    with latest as (
      select distinct on (ca.charity_id)
             ca.charity_id, ca.payload->>'submittedBy' as uid
        from charity_applications ca
       where ca.charity_id is not null
         and ca.payload->>'submittedBy' ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       order by ca.charity_id, ca.created_at desc
    )
    insert into charity_members (charity_id, user_id, role)
    select l.charity_id, u.id, 'owner'
      from latest l join users u on u.id = l.uid::uuid
    on conflict (charity_id, user_id) where scope = 'charity' do nothing
  `);
}

main()
  .catch((e) => {
    console.error("[migrate] failed:", e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
