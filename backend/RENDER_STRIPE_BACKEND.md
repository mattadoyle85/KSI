# Stand up the KSI Stripe backend on Render — step-by-step

Deploys `backend/server` (the real Express + Postgres + Firebase + Stripe Connect
server) via the repo's `render.yaml` Blueprint. It now serves the whole app core:
auth, giving/Stripe, **media uploads (Firebase Storage)**, and the **social feed**
(posts, comments, likes/saves, profiles, follows, notifications). Keep Stripe in
**test mode**. Secrets go **only** into Render env vars — never into git, chat, or files.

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
  - Events: `payment_intent.succeeded`, `payment_intent.payment_failed`, `account.updated`
  - Create it, then copy the **Signing secret** (`whsec_…`).
- Back in Render → `ksi-server` → Environment → set `STRIPE_WEBHOOK_SECRET` to that
  value → save (Render redeploys).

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

## 6. (optional) Seed demo data
Render → `ksi-server` → **Shell** → `npm run seed` — inserts the demo charities,
campaigns and users so there's something to test against. (The feed starts empty
until posts are created in-app.)

## When it's live, tell me:
- the service URL (e.g. `https://ksi-server.onrender.com`) and that `/health` is green.

Then I'll point a test build of the app at it (`EXPO_PUBLIC_API_URL`) and verify the
whole stack end to end:
- **Auth** — `GET /users/me` with a Firebase token
- **Social** — upload a photo, create a post, load the feed, like + comment, edit profile
- **Giving** — a test donation with Stripe's `4242…` test card, plus the Connect
  onboarding link
I'll also add the app's origin to `APP_ORIGIN` (CORS) for whatever host we test from.

> Notes: Render's free Postgres expires ~30 days (fine for testing; upgrade before
> relying on it). The free web service cold-starts after idle. Keep Stripe in test
> mode until the full flow is verified.
