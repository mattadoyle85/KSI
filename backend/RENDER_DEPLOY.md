# KSI on Render — setup guide

Two stages. **Stage 1** gets a live API URL today (the mock). **Stage 2** is the real
server you need for **Stripe** and persistent data. Stripe cannot be "connected" by
configuration alone — it needs server code holding the secret key (Connect + webhooks),
which is Stage 2.

---

## Stage 1 — Deploy the mock API (live in ~5 min)

**What it is:** `backend/mock` — a Node/Express server that implements the full app +
admin contract from **in-memory demo data**. No database, no Stripe. Data resets on every
restart/redeploy. Purpose: give the app and admin a real, live API URL immediately.

In the Render dashboard:

1. **New → Web Service** → connect the GitHub repo **`mattadoyle85/KSI`**.
2. Configure:
   - **Name:** `ksi-mock-api`
   - **Branch:** `main`
   - **Root Directory:** `backend/mock`
   - **Runtime:** `Node`
   - **Build Command:** `npm install --include=dev`
     ⚠️ Must include dev deps — `tsx` (the TS runner) is a devDependency, and Render sets
     `NODE_ENV=production`, which a plain `npm install` would skip, breaking the start command.
   - **Start Command:** `npm start`   (runs `tsx src/index.ts`)
   - **Health Check Path:** `/health`
   - **Instance Type:** Free is fine for a demo.
3. **Environment variables:** none required. The server reads the `PORT` Render injects.
4. Deploy. When live, check:
   - `https://ksi-mock-api.onrender.com/health` → `{"ok":true,"service":"ksi-mock-api",...}`
   - Admin endpoints exist: `/admin/overview`, `/admin/users`, `/admin/organizations`, `/admin/posts`.

> Free instances sleep after ~15 min idle (first request then cold-starts ~30s), and any
> in-memory data (new posts, moderation) is wiped on restart. Fine for a demo, not for real use.

### Point the app at the live API
In `ksi-app/.env.local` (and whatever env your web export uses):
```
EXPO_PUBLIC_API_URL=https://ksi-mock-api.onrender.com
```
Remove `EXPO_PUBLIC_STATIC_DATA` and `EXPO_PUBLIC_DEMO` so it leaves baked-snapshot/demo mode.
(The app currently signs in via Firebase; the mock accepts any/empty bearer token, so it still
works. Fully decoupling from Firebase would use the mock's `POST /auth/dev-login` — a small,
separate app change.)

---

## Stage 2 — The real backend (required for Stripe + persistence)

The mock can't take payments or keep data. To **connect Stripe** you need a real server.

### Provision on Render
1. **New → Postgres** → `ksi-db`. Copy its **Internal Database URL**.
2. *(Optional, later)* **New → Key Value** (Redis) → `ksi-kv` — for realtime/presence,
   rate limits, idempotency, caching (per `BACKEND_PLAN.md`).
3. **New → Web Service** for the real API (Node/Express or Kotlin/Spring — see `BACKEND_PLAN.md`),
   root dir = wherever the server lives, implementing `backend/openapi.yaml` on `backend/schema.sql`.

### What the server must implement for Stripe (BACKEND_PLAN.md §7)
- **Firebase auth:** verify `Authorization: Bearer <id token>` with the Firebase Admin SDK.
- **Donations:** create a Stripe **PaymentIntent** (with fee gross-up) and record it against the campaign.
- **Charity onboarding:** `POST /stripe-connect` → create a Stripe **Connect Express** account and
  return an **account link** the app opens.
- **Payouts:** admin-approved transfers to connected accounts (mirrors the admin "approve payout" step).
- **Webhooks:** `POST /webhooks/stripe` handling `payment_intent.succeeded/failed`, `account.updated`,
  and payout events — **verify the signature** against `STRIPE_WEBHOOK_SECRET`.

### Render environment variables (Settings → Environment; mark secrets as such)
| Key | Value | Notes |
|---|---|---|
| `DATABASE_URL` | *(Render Postgres internal URL)* | from step 1 |
| `STRIPE_SECRET_KEY` | `sk_test_…` | **TEST** key to start. Secret — never commit it. |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` | from the Stripe webhook you create below |
| `FIREBASE_PROJECT_ID` | `ksi-app-6ed14` | |
| `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | *(a Firebase service account)* | for Admin SDK token verification |
| `APP_ORIGIN` | your app/web origin(s) | CORS allowlist — **comma-separated**. Include the **admin console origin** (e.g. its Firebase Hosting URL) so the console can call `/admin/*`. |
| `ADMIN_EMAILS` | `shawnleege@gmail.com,matt@buildarray.com` | Founders promoted to `role='admin'` on sign-in, once their email is verified in Firebase → may use the admin console + `/admin/*`. Already the default; override to change the allowlist. |
| `ADMIN_SECOND_STEP_REQUIRED` | *(unset)* | `1` makes admins and moderators sign in with an authenticator code before they get any admin power. Off by default. Turn on last — see below. |

> **Admin console (separate Vite app in `admin/`).** It reads/writes this backend via its build-time `VITE_API_URL` (set it to this service's URL — see `admin/.env.example`) and authenticates with the signed-in admin's Firebase token. Make sure its deployed origin is in `APP_ORIGIN` above, and that each admin's email is in `ADMIN_EMAILS` (or they're a founder).

### Turning on two-step sign-in for admins
Do these in order; setting the variable first locks every admin out of the console.
1. Upgrade the Firebase project to **Identity Platform** (Firebase console → Authentication → Settings).
2. In the service's Render **Shell**, run `npm run second-step:enable`. It changes the live Firebase
   project, prints the setting before and after, and is safe to repeat.
3. Each founder sets up their authenticator app in the admin console. Check with
   `npm run second-step:status` (read-only): every founder should show at least one second factor.
4. Set `ADMIN_SECOND_STEP_REQUIRED=1`. To undo, clear it.

An admin who loses their phone is reset by a founder who signed in with their own code
(`POST /admin/second-step/reset`). Nobody can reset themselves, so keep two founders set up.

### Stripe dashboard (test mode)
1. Enable **Connect** → platform type **Express**.
2. Add a **webhook endpoint** → `https://<your-service>.onrender.com/webhooks/stripe`,
   subscribe to the events above, and copy the **signing secret** into `STRIPE_WEBHOOK_SECRET`.
3. In the client, set `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_…` (publishable key is safe in the client).

---

## Recommended order
1. **Stage 1 now** — deploy the mock, point the app at it → live end-to-end on demo data.
2. **Stage 2 next** — stand up Postgres + the real server, then wire Stripe Connect.

Keep Stripe in **test mode** until the Connect flow and webhooks are verified end-to-end.
