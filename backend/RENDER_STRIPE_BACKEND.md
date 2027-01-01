# Stand up the KSI Stripe backend on Render — step-by-step

Deploys `backend/server` (the real Express + Postgres + Firebase + Stripe Connect
server) via the repo's `render.yaml` Blueprint. It now serves the **whole app**:
auth, giving/Stripe, **media uploads (Firebase Storage)**, the **social feed**
(posts, comments, likes/saves, profiles, follows, notifications), **direct
messages**, **stories**, and **live rooms** (streams + REST chat/presence). Keep
Stripe in **test mode**. Secrets go **only** into Render env vars — never into git,
chat, or files.

> The database schema and every route query have been validated against Postgres
> locally, so `npm run migrate` and the endpoints should apply cleanly on first boot.

## Before you start — gather 3 secrets
1. **Firebase service account** (for verifying app ID tokens):
   Firebase console → project `ksi-app-6ed14` → ⚙ Project settings → **Service accounts**
   → **Generate new private key** → downloads a JSON. From it you need:
   - `client_email`  → env `FIREBASE_CLIENT_EMAIL`
   - `private_key`   → env `FIREBASE_PRIVATE_KEY` (copy the whole value, including the
     `-----BEGIN…` / `END…` lines and the `\n` sequences exactly as in the JSON)
2. **Stripe test secret key**: Stripe dashboard → make sure **Test mode** is ON →
   Developers → API keys → **Secret key** (`sk_test_…`) → env `STRIPE_SECRET_KEY`.
3. `STRIPE_WEBHOOK_SECRET` — you'll get this in step 4 (after the service exists).
   For now use a placeholder like `whsec_placeholder`.

## 1. Create the Blueprint
Render → **New → Blueprint** → connect the GitHub repo **`mattadoyle85/KSI`** →
Render reads `backend/server/render.yaml` and proposes:
- a **web service** `ksi-server` (root `backend/server`, build `npm install`,
  pre-deploy `npm run migrate`, start `npm start`, health check `/health`)
- a **Postgres** database `ksi-db` (wired to `DATABASE_URL` automatically)

## 2. Fill the secret env vars (the ones marked "sync:false")
When prompted (or in the service's **Environment** tab):
- `STRIPE_SECRET_KEY` = `sk_test_…`
- `FIREBASE_CLIENT_EMAIL` = (from the service-account JSON)
- `FIREBASE_PRIVATE_KEY` = (from the JSON; paste the full key with its `\n`s)
- `STRIPE_WEBHOOK_SECRET` = `whsec_placeholder` (replaced in step 4)

The rest (`DATABASE_URL`, `APP_ORIGIN`, `PLATFORM_FEE_BPS`, `FIREBASE_PROJECT_ID`,
`ADMIN_EMAILS`, connect URLs) are already set by the Blueprint.

## 3. Deploy + health check
Let it deploy. `migrate` creates the tables from `schema.sql` on first boot.
Verify: open `https://ksi-server.onrender.com/health` → `{"ok":true,"service":"ksi-server",…}`.
(Your service URL may differ — use whatever Render assigns.)

## 4. Stripe webhook + Connect
- Stripe dashboard (Test mode) → **Connect** → get started → platform type **Express**.
- Developers → **Webhooks** → **Add endpoint**:
  - URL: `https://ksi-server.onrender.com/webhooks/stripe`
  - Listen to: events on **your account**
  - Events: `payment_intent.succeeded`, `payment_intent.payment_failed`
  - Create it, then copy the **Signing secret** (`whsec_…`).
- Back in Render → `ksi-server` → Environment → set `STRIPE_WEBHOOK_SECRET` to that
  value → save (Render redeploys).
- Add a **second endpoint** with the same URL that listens to events on **connected
  accounts**, for `account.updated`. Set its signing secret as
  `STRIPE_CONNECT_WEBHOOK_SECRET` in Render. Without it, charities that finish
  onboarding are never marked ready, and donations to them are refused.

## 5. Enable Firebase Storage (for photo/video uploads)
Media bytes live in Firebase Storage (Google Cloud Storage), not in Postgres — the
DB only stores the object key. Backend-minted signed URLs are generated locally from
the service-account key (no extra IAM role needed), so there's nothing to grant.
- Firebase console → project `ksi-app-6ed14` → **Storage** → **Get started** (Test
  mode is fine to begin).
- Confirm the bucket name. The Blueprint sets `FIREBASE_STORAGE_BUCKET` to
  `ksi-app-6ed14.firebasestorage.app`; if the console shows the older
  `ksi-app-6ed14.appspot.com`, update that env var in Render to match.
- Storage **rules** (public read for media, signed-URL writes handle uploads):
  ```
  rules_version = '2';
  service firebase.storage {
    match /b/{bucket}/o {
      match /media/{allPaths=**} {
        allow read: if true;
        allow write: if false;  // uploads go through backend signed URLs
      }
    }
  }
  ```

## 5b. Create the private bucket (for charity registration documents)
Registration documents must not go in the bucket above. The app shows photos through
`https://storage.googleapis.com/…` links, which only work if that bucket is opened to
`allUsers`. Storage rules do not apply to those links, and a bucket-wide grant would
expose a "private" folder in it too. So documents get their own bucket:
- Google Cloud console → project `ksi-app-6ed14` → **Cloud Storage** → **Create**.
  Pick any free name (for example `ksi-app-6ed14-private`), **uniform** access
  control, and leave **Enforce public access prevention** on.
- Do not add it to Firebase Storage, and never grant `allUsers` or
  `allAuthenticatedUsers` on it.
- On that bucket, grant **Storage Object Admin** to the service account in
  `FIREBASE_CLIENT_EMAIL`.
- Render → `ksi-server` → **Environment** → set `PRIVATE_STORAGE_BUCKET` to its name.
- Check that `https://storage.googleapis.com/storage/v1/b/<name>/o`, opened signed
  out, answers 401 and not a list of files.

Until `PRIVATE_STORAGE_BUCKET` is set, the application form says documents can't be
uploaded. Files are PDF, JPG or PNG up to 5MB. They go through the server, so the
bucket needs no CORS setup. Admins open one through
`GET /admin/organizations/:id/document`, whose link works for 5 minutes.

## 6. (optional) Seed demo data
Render → `ksi-server` → **Shell** → `npm run seed` — inserts the demo dataset so the
app isn't empty on first open: charities, campaigns, users, a few text **posts**
(with likes/comments), two **stories**, a **DM thread**, a couple of
**notifications**, and a **live room** with chat. It's idempotent, so you can re-run
it safely. (Media is left to real in-app uploads — the seeded posts/stories are
text-only.)

## 7. Live infrastructure — decisions for later (not needed to go live)
Live rooms work today on the REST path (chat persists over HTTP, the client polls),
so none of this blocks launch. When you want true real-time + video:

- **Video broadcast (camera → viewers).** Needs a managed streaming service — this
  is the one piece we can't self-host cheaply. Recommended: **Mux** (RTMP in / HLS
  out, easiest; slots into the stream's `playbackUrl`). Alternatives: **Cloudflare
  Stream** (cheapest at scale) or **Amazon IVS** (low-latency, and its **IVS Chat**
  could also cover messaging). For multiple people on camera later, that's WebRTC:
  **LiveKit** (self-hostable), Agora, or Daily. *Avoid Twilio* — Twilio Live was shut
  down and Programmable Video is end-of-life.
- **Live messaging (chat / presence / notification push).** **No third party needed.**
  Render supports WebSockets, so we add a small WS layer to this same server:
  authenticate the socket with the Firebase token, join a room per stream, broadcast
  messages. $0 beyond the server we already pay for. The only caveat: a single
  instance holds sockets in memory, so if we ever scale to **multiple** instances
  we'd add a small **Redis** pub/sub to fan out across them — a later add, not now.
- **Cost note.** Streaming services bill per ingest-minute + delivery GB; budget this
  before turning video on. Messaging on our own WS stays free.

## When it's live, tell me:
- the service URL (e.g. `https://ksi-server.onrender.com`) and that `/health` is green.

Then I'll point a test build of the app at it (`EXPO_PUBLIC_API_URL`) and verify the
whole stack end to end:
- **Auth** — `GET /users/me` with a Firebase token
- **Social** — upload a photo, create a post, load the feed, like + comment, edit profile
- **Messaging** — search for a user, start a DM, send a message
- **Stories & live** — post a story, open a seeded live room and send chat
- **Giving** — a test donation with Stripe's `4242…` test card, plus the Connect
  onboarding link
I'll also add the app's origin to `APP_ORIGIN` (CORS) for whatever host we test from.

### Or run the smoke test yourself
`npm run smoke` hits a live backend as a signed-in user and checks the whole
stack in one shot — handy because a Firebase ID token expires in ~1 hour, so
running it yourself avoids passing a token around:

```
# from backend/server, with the deps installed
npm run smoke -- https://ksi-server.onrender.com "<FIREBASE_ID_TOKEN>"
```

It prints PASS / WARN / FAIL per endpoint. WARN means expected gating on a fresh
backend (e.g. a donation is 409 until a charity finishes Connect onboarding);
FAIL is a real problem (a FAIL on the Stripe or Storage step points at the
`STRIPE_SECRET_KEY` or Firebase Storage/Blaze setup respectively).

> Notes: the Blueprint now provisions paid tiers — web service `starter` (always
> on, no idle cold-starts) and Postgres `basic-256mb` (no 30-day expiry). Migrations
> run in `preDeployCommand`, which is a paid-plan feature. Keep Stripe in test mode
> until the full flow is verified.
