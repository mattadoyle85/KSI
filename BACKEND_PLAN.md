# KSI — Backend Plan

This plans the server behind the KSI app. The guiding principle: **match the
contract the app already speaks** so the client (this repo) works against the
real backend without changes. That contract is:

- **REST** base `EXPO_PUBLIC_API_URL` — see [`src/lib/api.ts`](src/lib/api.ts) for the endpoint map
- **Realtime** `EXPO_PUBLIC_WS_URL` — **STOMP over WebSocket**, see [`src/lib/ws.ts`](src/lib/ws.ts)
- **Auth** Firebase (Google / Apple / email) → a bearer token on every request
- **Payments** Stripe (Connect for charity payouts)

> The STOMP destination style (`/app/*` to send, `/topic/*` and `/user/queue/*`
> to subscribe) is Spring's WebSocket convention — strong evidence the original
> backend was **Spring Boot**. Matching it is the lowest-friction path.

---

## 1. Recommended stack

| Concern | Recommendation | Why |
|---|---|---|
| Language / framework | **Kotlin + Spring Boot 3** | Native STOMP broker matches the client; mature, boring, hireable |
| Database | **PostgreSQL 16** | Relational core (users, campaigns, donations, ledger) |
| Cache / presence / pub-sub | **Redis** | Viewer presence, rate limits, STOMP relay fan-out across instances |
| Realtime | **Spring WebSocket + STOMP**, Redis-backed relay | The client already speaks it |
| Auth | **Firebase Auth** (verify ID tokens with Firebase Admin SDK) | Google/Apple/email already wired in the app |
| Push | **Firebase Cloud Messaging** + **Expo Push** | App registers device tokens via `/api/v2/push/updateDeviceToken` |
| Payments | **Stripe** + **Stripe Connect** | Donations, fee gross-up, charity payouts/withdrawals |
| Object storage | **S3** or **GCS** + CDN (CloudFront / Cloudflare) | Post/clip media, avatars, registration docs |
| Live streaming | **Mux Live** or **Cloudflare Stream Live** (managed) | RTMP ingest + HLS playback without running media servers |
| Moderation | Image/text checks on upload + human review queue | The app has an admin moderation surface |
| Hosting | Containers on **Fly.io / Render / AWS ECS**; managed Postgres + Redis | Start simple, scale the WS layer horizontally |

**If the team prefers Node/TypeScript** instead of Spring: use NestJS + a STOMP
broker (RabbitMQ with the STOMP plugin, fronted by a WS gateway) so the client's
STOMP contract still holds. It's more wiring than Spring's built-in broker.

---

## 2. Architecture

```
          ┌──────────────────────── KSI app (this repo) ────────────────────────┐
          │  REST (Bearer token)                 STOMP / WebSocket               │
          └─────────┬───────────────────────────────────┬───────────────────────┘
                    ▼                                     ▼
            ┌───────────────┐                     ┌───────────────┐
            │  API service  │◄───── Redis ───────►│  WS / STOMP   │
            │ (Spring Boot) │   (presence, relay) │   service     │
            └───┬───┬───┬───┘                     └───────┬───────┘
                │   │   │                                 │
     Postgres ──┘   │   └── Stripe (Connect, webhooks)    └── Redis pub/sub
     Object store ──┘        Firebase (auth verify, FCM)
     Mux/Cloudflare (live ingest + HLS)        Expo Push
```

Run the REST API and the WebSocket/STOMP service as the same app to start; split
them later. Redis lets you scale WS instances and fan out stream chat.

---

## 3. Authentication

1. App signs in with **Firebase Auth** (Google, Apple, email/password — all
   already in the client).
2. App sends the Firebase **ID token** as `Authorization: Bearer <token>`.
3. Backend verifies it with the **Firebase Admin SDK**, upserts a `users` row on
   first sight, and authorizes by the Firebase UID.
4. STOMP `CONNECT` carries the same bearer header (the client already sets it in
   `ws.ts`); a channel interceptor validates it and binds the principal so
   `/user/queue/*` routes to the right person.

Roles: `USER`, `CHARITY_ADMIN` (verified org), `MODERATOR`, `ADMIN` — gate the
`/admin/*` endpoints and moderation queues.

---

## 4. Data model (core tables)

- **users** — firebase_uid, handle, name, avatar, bio, interests[]
- **follows** — follower_id, followee_id
- **posts** — author_id, caption, media[], campaign_id?, visibility, counts
- **media** — owner_id, type (image/video), storage_key, width/height, duration
- **comments** — post_id, author_id, body, parent_id?
- **reactions** — post_id/comment_id, user_id, type (like)
- **prayers** — post_id?, author_id, body (if prayers are distinct from comments)
- **charities** — name, legal_name, country, type, tax_id, status
  (pending/approved/rejected), stripe_account_id, verified_at
- **charity_applications** — the org form payload + registration_document_key
- **campaigns** — charity_id, title, story, goal, currency, ends_at, status
- **donations** — campaign_id, donor_id?, amount, fee_covered, anonymous,
  message, stripe_payment_intent_id, status
- **streams** — host_id (charity/user), campaign_id?, title, status
  (scheduled/live/ended), playback_url, started_at
- **stream_viewers** — stream_id, user_id, joined_at, last_heartbeat (or Redis)
- **chat_messages** — stream_id, author_id, body, kind (message/donation/system)
- **notifications** — user_id, type, actor_id, target, read_at
- **ledger / balances** — per-charity available balance (append-only entries)
- **payouts / withdrawals** — charity_id, amount, status, approved_by, stripe_transfer_id
- **devices** — user_id, expo_push_token / fcm_token

Money: store **integer minor units** (cents) + currency; never floats.

---

## 5. REST API

Implement the endpoint map in [`src/lib/api.ts`](src/lib/api.ts) — it is the
spec. Grouped:

- **Auth/users:** `GET /users/me`, `PATCH /users/me/interests`,
  `GET /users/{id}`, `GET /user/media/{id}`, `POST /users/me/deleteContent`,
  `GET /users/me/export/donations.csv`
- **Feed:** `GET /feed?cursor=`, `GET /stories`
- **Posts/comments/reactions:** CRUD + `GET/POST /posts/{id}/comments`,
  `POST /posts/{id}/like`
- **Campaigns:** `GET /campaigns/category`, `GET /campaigns/{id}`
- **Charities:** `POST /charities/apply`, `GET /charities/{id}`
- **Streams:** `GET /public/streams/my-stream`, `GET /streams/{id}/viewers`,
  `POST /streams/{id}/viewer/heartbeat`, `POST /streams/{id}/viewer/leave`,
  `GET /streams/{id}/stats`
- **Prayers:** `GET /prayers`, `GET/POST /prayers/{id}/comments`
- **Achievements:** `GET /achievements`
- **Notifications:** `GET /notifications`, `GET /notifications/unread-count`,
  `POST /notifications/read-all`, `PATCH /notifications/email-preferences`
- **Payments:** `POST /stripe-connect` (onboarding link), `GET /payouts/methods`,
  `GET /withdrawals/balance`, `POST /withdrawals/request`
- **Push:** `POST /api/v2/push/updateDeviceToken`
- **Admin:** `/admin/moderation/pending-count`, `/admin/video-moderation/pending`,
  `/withdrawals/admin/pending`, `/withdrawals/admin/all`,
  `/withdrawals/admin/charity/approve`, `POST /chat/ban`

Conventions: cursor pagination, `Idempotency-Key` on donation/withdrawal POSTs,
standard problem+json errors (the client surfaces `ApiError`).

---

## 6. Realtime (STOMP) — from [`src/lib/ws.ts`](src/lib/ws.ts)

- **Broker:** Spring `enableStompBrokerRelay` (or simple broker + Redis) with a
  `/user` destination prefix and `/app` application prefix.
- **Subscribe:** `/topic/stream/{id}` (stream chat broadcast),
  `/user/queue/notifications`, `/user/queue/moderation`, `/user/queue/errors`
- **Send:** `/app/chat.send`, `/app/chat.delete`
- On `chat.send`: validate + moderate, persist, broadcast to
  `/topic/stream/{id}`; donations also post a `kind: "donation"` message.
- **Presence:** track viewers in Redis keyed by stream; the REST heartbeat
  (`/streams/{id}/viewer/heartbeat`) refreshes TTL; `viewers`/`stats` read it.

---

## 7. Payments (Stripe Connect)

- Each approved charity is a **Stripe connected account** (Express). Onboarding
  via `POST /stripe-connect` → returns an account link the app opens.
- **Donations:** create a **PaymentIntent** `on_behalf_of` / with
  `transfer_data.destination` = charity account. The donor-covers-fees math is
  already in the client (`processingFee`, grossed up to `(amount+0.30)/(1-0.029)`);
  mirror it server-side as the source of truth.
- **Anonymous** donations: store donor but hide from public donor lists.
- **Balances & withdrawals:** maintain a ledger per charity. `withdrawals/request`
  creates a pending withdrawal; an **admin approves** (`/withdrawals/admin/charity/approve`)
  before a Stripe **payout/transfer** executes — matching the app's "admin
  approves each payout" copy.
- **Webhooks:** `payment_intent.succeeded/failed`, `account.updated`,
  `payout.*` → update donations, balances, charity status. Verify signatures.
- Never trust client amounts; recompute totals and fees on the server.

---

## 8. Media & live streaming

- **Uploads:** app requests a presigned URL, PUTs media to object storage, then
  references the key. Transcode images (thumbnails) and videos (HLS) async.
- **Registration documents** (org application): private bucket, access limited to
  reviewers — matches "Only KSI's reviewers can open it."
- **Live:** create a stream → provider gives an **RTMP ingest** URL + stream key
  for the broadcaster and an **HLS playback URL** for viewers (store on `streams`).
  Recommend **Mux Live** or **Cloudflare Stream Live** (managed; no media servers).
  Chat/presence run over STOMP as above; recordings become VOD posts.

---

## 9. Moderation & safety

- Text (comments, chat, captions) and media screened on write; obvious hits
  blocked, the rest queued to `/admin/moderation/*` and `/admin/video-moderation/*`.
- `POST /chat/ban` removes a user from a stream's chat.
- Sanctions screening on charity applications (the org page states this).

---

## 10. Environments & how the app connects

- **dev / staging / prod**, each with its own DB, Stripe keys (test vs live),
  Firebase project, and storage bucket.
- Point the app at a backend by setting, in `.env`:
  - `EXPO_PUBLIC_API_URL=https://api-staging.yourdomain.org`
  - `EXPO_PUBLIC_WS_URL=wss://api-staging.yourdomain.org/ws`
  - plus `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`, Google client IDs, and the native
    Firebase config files (`google-services.json` / `GoogleService-Info.plist`).
- Remove `EXPO_PUBLIC_DEMO=1` for real builds (that flag drives the guest/sample mode).

---

## 11. Phased build order

**Phase 0 — foundations (1 wk):** repo, Postgres, Firebase token verification,
`users` + `GET /users/me`, CI/deploy, staging environment. App can sign in for real.

**Phase 1 — social core (2–3 wk):** posts, media upload, feed, stories, comments,
likes, follows, profiles, notifications + push. The app's main screens go live.

**Phase 2 — giving (2–3 wk):** charities + the application/review flow, campaigns,
Stripe Connect onboarding, donations with fee gross-up, balances. The Give sheet
works end to end.

**Phase 3 — realtime & live (2–3 wk):** STOMP chat + presence, live streaming
(ingest/playback), stream donations, VOD. Live room + clips go live.

**Phase 4 — payouts & admin (1–2 wk):** withdrawals, admin approval, moderation
queues, sanctions screening, exports.

**Phase 5 — hardening:** rate limits, idempotency, observability, load-testing the
WS layer, security review.

---

## 12. Open decisions for the team

1. **Language:** Kotlin/Spring (recommended, matches STOMP) vs Node/Nest (+ RabbitMQ STOMP).
2. **Live provider:** Mux vs Cloudflare Stream vs self-hosted (LiveKit/IVS).
3. **Cloud:** AWS vs GCP vs Fly/Render — likely GCP given the existing Firebase.
4. **Who owns Stripe:** KSI as the platform account; charities as connected accounts.
5. **Data residency / compliance:** donations + PII imply PCI-SAQ-A (via Stripe)
   and a privacy/retention policy.

---

*The client in this repo is the living API contract — `src/lib/api.ts` and
`src/lib/ws.ts` define exactly what the backend must serve.*
