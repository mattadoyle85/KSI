-- KSI — PostgreSQL schema (core tables).
-- Derived from BACKEND_PLAN.md §4 + BACKEND_WORK_PLAN.md. Money is always
-- integer minor units (cents) + a currency; never floats. Timestamps are UTC.
-- This is the design reference for the real backend; the local mock keeps the
-- same shapes in memory.

create extension if not exists "pgcrypto";  -- gen_random_uuid()

-- ── Identity & social graph ─────────────────────────────────────────────────
create table users (
  id            uuid primary key default gen_random_uuid(),
  firebase_uid  text unique not null,
  handle        text unique not null,
  name          text not null,
  email         text,
  avatar_key    text,
  bio           text,
  interests     text[] not null default '{}',
  stripe_customer_id text,   -- lazily created Stripe Customer for saved cards
  role          text not null default 'user'
                  check (role in ('user','charity_admin','moderator','admin')),
  status        text not null default 'active'
                  check (status in ('active','suspended','pending')),
  verified      boolean not null default false,
  created_at    timestamptz not null default now()
);

create table follows (
  follower_id uuid not null references users(id) on delete cascade,
  followee_id uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id)
);

create table blocks (
  blocker_id uuid not null references users(id) on delete cascade,
  blocked_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- ── Media ───────────────────────────────────────────────────────────────────
create table media (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid references users(id) on delete set null,
  type        text not null check (type in ('image','video')),
  storage_key text not null,
  width       int,
  height      int,
  duration_ms int,
  status      text not null default 'ready',
  created_at  timestamptz not null default now()
);

-- ── Posts, comments, reactions, saves ───────────────────────────────────────
create table posts (
  id             uuid primary key default gen_random_uuid(),
  author_id      uuid not null references users(id) on delete cascade,
  caption        text,
  campaign_id    uuid,                             -- references campaigns(id)
  visibility     text not null default 'public'
                   check (visibility in ('public','followers')),
  like_count     int not null default 0,
  comment_count  int not null default 0,
  share_count    int not null default 0,
  created_at     timestamptz not null default now(),
  boosted_at     timestamptz                      -- set by an admin boost; resurfaces the post in the feed
);
create index on posts (author_id, created_at desc);

-- Ordered media on a post (a single item or an images[] carousel).
create table post_media (
  post_id  uuid not null references posts(id) on delete cascade,
  ordinal  int not null,
  media_id uuid not null references media(id) on delete cascade,
  primary key (post_id, ordinal)
);

create table comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references posts(id) on delete cascade,
  author_id  uuid not null references users(id) on delete cascade,
  parent_id  uuid references comments(id) on delete cascade,
  body       text not null,
  like_count int not null default 0,
  created_at timestamptz not null default now()
);
create index on comments (post_id, created_at);

create table reactions (          -- likes on a post or comment
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  post_id    uuid references posts(id) on delete cascade,
  comment_id uuid references comments(id) on delete cascade,
  type       text not null default 'like',
  created_at timestamptz not null default now(),
  unique (user_id, post_id, comment_id, type)
);

create table saves (              -- bookmarks
  user_id    uuid not null references users(id) on delete cascade,
  post_id    uuid not null references posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- ── Stories (24h) ────────────────────────────────────────────────────────────
create table stories (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on stories (author_id, expires_at);

create table story_frames (
  id           uuid primary key default gen_random_uuid(),
  story_id     uuid not null references stories(id) on delete cascade,
  ordinal      int not null,
  kind         text not null check (kind in ('image','video','text')),
  media_id     uuid references media(id) on delete set null,
  bg_gradient  text[],
  text         text,
  text_color   text
);

create table story_views (
  story_id  uuid not null references stories(id) on delete cascade,
  viewer_id uuid not null references users(id) on delete cascade,
  seen_at   timestamptz not null default now(),
  primary key (story_id, viewer_id)
);

-- ── Direct messaging ─────────────────────────────────────────────────────────
create table conversations (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table conversation_participants (
  conversation_id uuid not null references conversations(id) on delete cascade,
  user_id         uuid not null references users(id) on delete cascade,
  last_read_at    timestamptz,
  muted           boolean not null default false,
  primary key (conversation_id, user_id)
);

create table dm_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id       uuid not null references users(id) on delete cascade,
  body            text not null,
  read_at         timestamptz,
  created_at      timestamptz not null default now()
);
create index on dm_messages (conversation_id, created_at);

-- ── Notifications & devices ──────────────────────────────────────────────────
create table notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  type       text not null check (type in ('like','comment','follow','mention','gift','charity_approved')),
  actor_id   uuid references users(id) on delete set null,
  target     text,                              -- e.g. 'post:<id>'
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (user_id, created_at desc);

create table devices (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  push_token text not null,
  platform   text,
  created_at timestamptz not null default now(),
  unique (user_id, push_token)
);

-- ── Charities, campaigns, giving ─────────────────────────────────────────────
create table charities (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  legal_name        text,
  country           text,
  type              text,
  tax_id            text,
  status            text not null default 'pending'
                      check (status in ('approved','pending','rejected')),
  stripe_account_id text,
  charges_enabled   boolean not null default false,
  payouts_enabled   boolean not null default false,
  logo_key          text,                            -- icon/logo object key (square)
  hero_key          text,                            -- hero/banner object key (wide, top of org page)
  verified_at       timestamptz,
  created_at        timestamptz not null default now()
);

create table charity_applications (
  id            uuid primary key default gen_random_uuid(),
  charity_id    uuid references charities(id) on delete cascade,
  payload       jsonb not null,
  document_key  text,                           -- private registration doc
  created_at    timestamptz not null default now()
);

create table campaigns (
  id          uuid primary key default gen_random_uuid(),
  charity_id  uuid not null references charities(id) on delete cascade,
  title       text not null,
  story       text,
  goal_cents  bigint not null,
  raised_cents bigint not null default 0,
  currency    text not null default 'GBP',
  status      text not null default 'active',
  is_primary  boolean not null default false,   -- the charity's MAIN give target
  ends_at     timestamptz,
  created_at  timestamptz not null default now()
);
-- A charity has at most one primary (main) campaign — the default Give target.
create unique index campaigns_one_primary on campaigns (charity_id) where is_primary;

-- Users linked to a charity (or, later, a campaign), with their role.
--   owner     — administers AND holds the money path (Stripe onboarding, payouts,
--               bank). An org must always keep at least one owner.
--   admin     — administers content/campaigns only, never the money path.
--   supporter — connected only, no management; gets a Give button on their posts.
-- `scope` lets a row point at a whole charity (Round 1) or, later, a single
-- campaign. For charity scope campaign_id is null; for campaign scope it is set.
-- Two partial unique indexes enforce one membership row per (charity,user) in
-- charity scope and per (campaign,user) in campaign scope (a plain PK can't,
-- because campaign_id is null for charity rows). Nothing FKs this table.
create table charity_members (
  charity_id  uuid not null references charities(id) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  role        text not null check (role in ('owner','admin','supporter')),
  scope       text not null default 'charity' check (scope in ('charity','campaign')),
  campaign_id uuid references campaigns(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create unique index charity_members_charity_user_uq
  on charity_members (charity_id, user_id) where scope = 'charity';
create unique index charity_members_campaign_user_uq
  on charity_members (campaign_id, user_id) where scope = 'campaign';
create index on charity_members (user_id);

create table donations (
  id                       uuid primary key default gen_random_uuid(),
  campaign_id              uuid not null references campaigns(id) on delete cascade,
  donor_id                 uuid references users(id) on delete set null,
  amount_cents             bigint not null,
  currency                 text not null,
  fee_covered              boolean not null default false,
  anonymous                boolean not null default false,
  message                  text,
  stripe_payment_intent_id text,
  status                   text not null default 'pending',
  created_at               timestamptz not null default now()
);
create index on donations (campaign_id, created_at desc);

-- Append-only ledger per charity + withdrawals (admin-approved before payout).
create table ledger_entries (
  id          uuid primary key default gen_random_uuid(),
  charity_id  uuid not null references charities(id) on delete cascade,
  amount_cents bigint not null,                 -- +credit / -debit
  currency    text not null,
  reason      text,
  created_at  timestamptz not null default now()
);

create table withdrawals (
  id                 uuid primary key default gen_random_uuid(),
  charity_id         uuid not null references charities(id) on delete cascade,
  amount_cents       bigint not null,
  currency           text not null,
  status             text not null default 'pending'
                       check (status in ('pending','approved','paid','rejected')),
  approved_by        uuid references users(id),
  stripe_transfer_id text,
  created_at         timestamptz not null default now()
);

-- ── Moderation ───────────────────────────────────────────────────────────────
create table reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references users(id) on delete set null,
  target_type text not null check (target_type in ('post','clip','comment','user','campaign')),
  target_id   uuid not null,
  reason      text,
  status      text not null default 'open',
  created_at  timestamptz not null default now()
);

-- ── Live rooms ────────────────────────────────────────────────────────────────
create table streams (
  id           uuid primary key default gen_random_uuid(),
  host_id      uuid not null references users(id) on delete cascade,
  title        text not null,
  campaign_id  uuid,                             -- references campaigns(id)
  status       text not null default 'starting'
                 check (status in ('starting','live','ended')),
  playback_url text,                             -- viewer HLS manifest
  -- Live-video provider wiring (Cloudflare Stream). Null when no provider is
  -- configured (the room then shows the themed placeholder).
  provider     text,                             -- e.g. 'cloudflare'
  provider_uid text,                             -- provider live-input id
  ingest_url   text,                             -- broadcaster push endpoint (WHIP/RTMPS)
  ingest_key   text,                             -- broadcaster stream key (host-only, never returned to viewers)
  recording_uid text,                            -- provider VOD id once the recording is ready
  started_at   timestamptz not null default now(),
  ended_at     timestamptz
);
create index on streams (status, started_at desc);

create table stream_messages (
  id           uuid primary key default gen_random_uuid(),
  stream_id    uuid not null references streams(id) on delete cascade,
  author_id    uuid not null references users(id) on delete cascade,
  kind         text not null default 'message'
                 check (kind in ('message','donation','system')),
  body         text not null,
  amount_cents int,
  currency     text,
  created_at   timestamptz not null default now()
);
create index on stream_messages (stream_id, created_at);

create table stream_viewers (
  stream_id uuid not null references streams(id) on delete cascade,
  viewer_id uuid not null references users(id) on delete cascade,
  last_seen timestamptz not null default now(),
  primary key (stream_id, viewer_id)
);
