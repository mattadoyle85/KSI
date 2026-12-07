# KSI Backend — Instagram-style Work Breakdown

Everything the backend must do to make the **social core** of the app real —
feed, posts, stories, engagement, direct messages, notifications, search,
moderation — broken into epics a team can turn into tickets.

- **Architecture, stack, auth, hosting:** see [`BACKEND_PLAN.md`](BACKEND_PLAN.md) (Spring Boot + Postgres + Redis + Firebase + STOMP). This doc is the *what to build*, that one is the *how it's shaped*.
- **The client is the contract.** Every endpoint below is one the app already calls — see [`src/lib/api.ts`](src/lib/api.ts) and `BACKEND_PLAN.md` §13. Build to it and the app works unchanged.
- **Out of scope here** (KSI-specific, covered in `BACKEND_PLAN.md`): giving/donations/Stripe, charities, campaigns, live streaming + VOD, payouts/withdrawals, admin moderation console.
- **Conventions for every endpoint:** Firebase bearer auth, cursor pagination, `Idempotency-Key` on mutating POSTs, problem+json errors, integer counts returned so the client can render without a refetch, and **blocked-user filtering applied server-side** on every list.

---

## Accounts & setup checklist

Create every account **under KSI's ownership**, add Matt as a user, and store
all keys/passwords in **KSI's password manager** — never in this repo, `.env`
commits, email, or chat.

### Core backend — sign up now
- [ ] **Render** — API + WebSocket hosting. Inside Render also create **Render Postgres** (database) and **Render Key Value** (Redis — realtime relay, presence, rate limits, idempotency, caching).
- [ ] **Firebase** — new KSI-owned project: sign-in (Google / Apple / email), push (FCM), and media storage (Firebase Storage, CDN-backed).
- [ ] **Stripe** — payments + Connect for charity payouts (login to be provided).
- [ ] **Postmark** — transactional email.
- [ ] **Twilio** — SMS *(confirm purpose — see note below)*.

### To ship the iOS / Android apps
- [ ] **Apple Developer Program** — $99/yr. App Store **and** "Sign in with Apple" (already wired in the app).
- [ ] **Google Play Console** — $25 one-time. Play Store.
- [ ] **Expo / EAS** — builds + over-the-air updates, under a KSI Expo account.

### Conditional / optional
- [ ] **Mux** *or* **Cloudflare Stream** — only if live streaming is a launch feature (Render can't do video ingest).
- [ ] **Sentry** *(recommended)* — error/crash monitoring.

### Access needed (not a new sign-up)
- [ ] **Domain DNS** — access to wherever `kingdomseedinternational.org` DNS is managed, to add the `api.` record and Postmark's sending records. Nameservers + root email records must be cleared with Shawn first (`BACKEND_PLAN.md` §14).

### Notes
- **Twilio** is redundant if it's only for phone-login OTP (Firebase Auth does that natively). Keep it for SMS *alerts/notifications*; drop it if it was just for sign-in codes.
- **Postmark** needs DKIM + a return-path record; use a **sending subdomain** (e.g. `mail.kingdomseedinternational.org`) so the root MX/SPF stay untouched — still a DNS change to clear with Shawn.
- **Backend language:** the plan recommends **Kotlin + Spring Boot** (native STOMP) on Render; Node/NestJS is the alternative. This is the one code-level decision that shapes the realtime layer.

---

## Epic 0 — Platform foundations

The spine everything else sits on. Nothing social ships until this is up.

- **0.1 User identity** — verify Firebase ID tokens, upsert a `users` row on first sight, resolve the principal for REST + STOMP. `GET /users/me`, `PATCH /users/me` (handle, name, bio, avatar).
- **0.2 Media pipeline** — presigned upload, object storage + CDN, async image thumbnails and video transcode (HLS). `POST /media/video-upload` (direct-upload target), `POST /media` (image multipart). Returns a stable key/URL the rest of the app references.
- **0.3 Cross-cutting middleware** — cursor pagination helper, idempotency store (Redis), rate limiting, request validation, error shape, structured logging/tracing.
- **0.4 Environments** — dev / staging / prod, each with its own DB, storage bucket, Firebase project (see `BACKEND_PLAN.md` §10, §14).

**Tables:** `users`, `media`.
**Done when:** the app signs in for real against staging and `GET /users/me` returns the signed-in user.

---

## Epic 1 — Social graph (profiles, follows, blocks)

- **1.1 Public profile** — `GET /users/{id}/profile` (counts: posts/followers/following, isFollowing, isBlocked), `GET /users/{id}/posts` (that user's grid, paginated).
- **1.2 Follow** — `POST /users/{id}/follow` (toggle), with follower/following counts; emits a `follow` notification.
- **1.3 Block** — `POST /users/{id}/block` (toggle). On block: remove the follow both ways, and **filter the blocked user everywhere** — feed, comments, search, stories, DMs. This is a cross-cutting rule, not just a row.
- **1.4 Interests** — `PATCH /users/me/interests` (feeds discovery/ranking later).

**Tables:** `follows` (follower_id, followee_id), `blocks` (blocker_id, blocked_id).
**Done when:** you can follow/unfollow and block, counts update, and a blocked user disappears from your surfaces.

---

## Epic 2 — Posts & media

- **2.1 Create post** — `POST /posts` (caption, media key(s) from Epic 0, visibility public/followers). Fan-out hook to followers' feeds (Epic 3).
- **2.2 Read / delete** — `GET /posts/{id}` (with viewer's liked/saved state + counts), `DELETE /posts/{id}` (author only; cascade comments/reactions).
- **2.3 Media variants** — serve the right image size / HLS rendition per client; posters for video.

**Tables:** `posts` (author_id, caption, media[], visibility, counts), reuses `media`.
**Done when:** a post with a photo or video is created, appears on the author's profile, and opens at `/p/{id}`.

---

## Epic 3 — Home feed

- **3.1 Feed assembly** — `GET /feed?cursor=`: posts from people you follow (+ own), reverse-chron to start. Decide **fan-out-on-write** (feed table per user) vs **fan-out-on-read** (query at request time); start on-read, add a cache, move hot users to on-write if needed.
- **3.2 Hydration** — attach author, media, counts, and the viewer's liked/saved state in one response (no N+1 on the client).
- **3.3 Stories rail** — `GET /stories` returns unexpired stories from people you follow, plus your own, with per-author seen-state (Epic 4).

**Tables:** optional `feed_entries` if fan-out-on-write.
**Done when:** the home feed paginates with correct author/engagement state and the story rail is populated.

---

## Epic 4 — Stories

- **4.1 Create** — `POST /stories`: a frame from an uploaded media key, or a text/gradient frame (bg + text + colour). Sets `expires_at = created + 24h`.
- **4.2 Playback** — `GET /stories/{authorId}` returns the ordered unexpired frames.
- **4.3 Seen-state** — `POST /stories/{id}/view` records a view; the rail greys an author once all frames are seen.
- **4.4 Expiry** — read-time filter on `expires_at` + a cleanup job; viewer list for your own story.

**Tables:** `stories` (author_id, expires_at), `story_frames` (ordinal, kind, media_key?, bg, text, text_color), `story_views` (story_id, viewer_id, seen_at).
**Done when:** you can post a photo/video/text story, others see it in the rail, it plays, greys when seen, and vanishes after 24h.

---

## Epic 5 — Engagement (likes, comments, saves, shares)

- **5.1 Likes** — `POST /posts/{id}/like` (toggle), returns `{liked, likeCount}`; emits a `like` notification (aggregated — "X and N others").
- **5.2 Comments + threads** — `GET /posts/{id}/comments` (paginated, with reply threads), `POST /posts/{id}/comments` (body, optional parent_id for a reply), comment likes, `@`-mentions; emits `comment`/`mention` notifications.
- **5.3 Saves** — `POST /posts/{id}/save` (toggle bookmark); feeds the profile "saved" tab.
- **5.4 Shares** — `POST /posts/{id}/share` (increments share count; share-to-DM reuses Epic 6).

**Tables:** `reactions` (target, user_id, type), `comments` (post_id, author_id, body, parent_id?), `saves` (user_id, post_id).
**Done when:** like/comment/reply/save/share all persist, counts are correct, and each raises the right notification.

---

## Epic 6 — Direct messaging

The biggest net-new subsystem (the app's DM UI is built; there's no server yet).

- **6.1 Conversations** — `POST /conversations` (find-or-create 1:1 with a user), `GET /conversations` (inbox: last message + unread count per row, most-recent first).
- **6.2 Messages** — `GET /conversations/{id}/messages?cursor=` (history), `POST /conversations/{id}/messages` (send).
- **6.3 Read state** — `POST /conversations/{id}/read` (clears unread, drives "Seen" + the home-header badge).
- **6.4 Realtime** — deliver inbound messages, typing, and read receipts over STOMP `/user/queue/messages`; send via `/app/dm.send` or POST + server push.
- **6.5 Safety** — blocked users can't start or send; participant-scoped authorization on every read/write.

**Tables:** `conversations`, `conversation_participants` (last_read_at, muted), `dm_messages` (sender_id, body, read_at). Participant table leaves room for groups later.
**Done when:** the inbox lists real conversations, threads load and send, unread + "Seen" are correct, and messages arrive live.

---

## Epic 7 — Notifications & activity

- **7.1 Generation** — like/comment/follow/mention/gift events write `notifications` rows (with actor, target, type), aggregating where sensible.
- **7.2 Feeds** — `GET /notifications` (grouped/paginated), `GET /notifications/unread-count`, `POST /notifications/read-all`, `PATCH /notifications/email-preferences`.
- **7.3 Realtime + push** — `/user/queue/notifications` over STOMP for live badges; device registration `POST /api/v2/push/updateDeviceToken` + FCM/Expo push for background.

**Tables:** `notifications`, `devices` (user_id, push_token).
**Done when:** actions raise notifications that show in the activity screen, unread badges update live, and push arrives when backgrounded.

---

## Epic 8 — Search & discovery

- **8.1 Search** — `GET /search?q=`: users (name/handle), plus posts/campaigns/charities (the app has segments). Start with Postgres trigram/`tsvector`; move to a search service if needed.
- **8.2 Explore / clips** — `GET /clips` (vertical video feed), an explore grid of recent/popular public posts, excluding blocked and already-seen where possible.

**Done when:** searching returns ranked users/posts and the explore + clips tabs are populated.

---

## Epic 9 — Realtime infrastructure

Underpins Epics 6 and 7.

- **9.1 STOMP gateway** — Spring WebSocket, bearer auth on `CONNECT`, principal binding so `/user/queue/*` routes correctly.
- **9.2 Scale-out** — Redis relay so multiple WS instances share subscriptions; presence/typing TTLs in Redis.
- **9.3 Destinations** — `/user/queue/notifications`, `/user/queue/messages`, `/user/queue/errors`; `/app/dm.send`.

**Done when:** two devices exchange DMs and notifications live, across more than one server instance.

---

## Epic 10 — Moderation & safety

- **10.1 Reports** — `POST /reports` `{targetType: post|clip|comment|user|campaign, targetId, reason?}` into a review queue.
- **10.2 Block enforcement** — the Epic 1.3 filter applied consistently (feed, comments, DMs, search, stories).
- **10.3 Content screening** — text + media checks on write; obvious hits blocked, the rest queued (the app has an admin surface — see `BACKEND_PLAN.md` §9).
- **10.4 Rate/abuse limits** — per-user limits on posting, following, messaging, reporting.

**Tables:** `reports`.
**Done when:** content can be reported, blocks are enforced everywhere, and abuse limits hold.

---

## Cross-cutting checklist (applies to every epic)

- Cursor pagination on every list; stable ordering.
- Idempotency keys on create/like/follow/message/report.
- Integer counts returned on mutations so the client doesn't refetch.
- Server-side block filtering on every list endpoint.
- Caching (Redis) for hot reads: feed pages, profile headers, counts.
- Observability: request tracing, error rates, WS connection metrics, media pipeline lag.
- Media served via CDN; signed URLs for anything private.

---

## Suggested build sequence

| Milestone | Epics | Outcome |
|---|---|---|
| **M1 — Foundations** | 0 | Real sign-in + media uploads on staging. |
| **M2 — Social core** | 1, 2, 3 | Follow people, post photos/video, see a real home feed + profiles. |
| **M3 — Engagement** | 5, 4 | Likes, comments/threads, saves, shares; stories live end-to-end. |
| **M4 — Realtime** | 9, 6, 7 | DMs, live notifications, push. |
| **M5 — Discovery** | 8 | Search, explore, clips. |
| **M6 — Safety & hardening** | 10 + cross-cutting | Reports, block enforcement, rate limits, caching, observability. |

Rough order-of-magnitude: M1 ~1 wk, M2 ~2–3 wk, M3 ~2–3 wk, M4 ~2–3 wk, M5 ~1–2 wk, M6 ~1–2 wk — with the KSI-specific giving/live work (in `BACKEND_PLAN.md`) slotting in alongside M3–M4.

> Blocked until KSI ownership + DNS decisions are made (`BACKEND_PLAN.md` §14): M1 can't produce a live staging URL without them.
