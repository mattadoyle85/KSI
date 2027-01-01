# KSI server (scaffold)

The real backend — **Express + Postgres + Firebase auth + Stripe Connect**. It
implements the giving / charity / admin slice of [`../openapi.yaml`](../openapi.yaml)
against [`../schema.sql`](../schema.sql). This is what makes **Stripe** actually
work; the in-memory `../mock` cannot.

> Scaffold status: the payment path (Connect onboarding, donation PaymentIntents,
> webhooks) is implemented end to end. Feed/stories/DMs/notifications from the
> schema are **not** built yet — add them as routers the same way.

## What's here

```
src/
  env.ts            validated config from env (fails fast on missing secrets)
  db.ts             pg Pool + query() + tx() transaction helper
  firebase.ts       Firebase Admin — verifies app ID tokens
  stripe.ts         Stripe client + fee math
  auth.ts           requireAuth (verify token + upsert user) / requireAdmin
  http.ts           asyncHandler + error handler
  index.ts          app wiring (webhook mounted raw, before express.json)
  routes/
    me.ts           GET /users/me, /users/:id
    charities.ts    GET /charities/:id, POST /charities/apply
    charityDocuments.ts  POST /charities/:id/document (private upload),
                    GET /admin/organizations/:id/document (5-minute link)
    campaigns.ts    GET /campaigns, /campaigns/:id
    giving.ts       POST /campaigns/:id/donate, GET /users/me/donations
    connect.ts      POST /stripe-connect, GET /stripe-connect/status
    webhooks.ts     POST /webhooks/stripe
    admin.ts        GET /admin/overview|users|organizations|posts, approve/reject,
                    DELETE /admin/posts/:id, withdrawals pending/approve
  scripts/
    migrate.ts      apply ../schema.sql (idempotent)
    seed.ts         insert the app's demo dataset (idempotent)
```

## The Stripe model (destination charges)

- A charity onboards via **Connect Express** (`POST /stripe-connect` → account link).
- A donation is a **PaymentIntent** on the platform with
  `transfer_data.destination = <charity account>` and an `application_fee_amount`
  (KSI's cut, `PLATFORM_FEE_BPS`). Money lands in the charity's balance; KSI keeps the fee.
- The **webhook** (`payment_intent.succeeded`) is the source of truth: it marks
  the donation paid, bumps `campaigns.raised_cents`, and writes a ledger entry —
  idempotently, so retries never double-count. `account.updated` keeps the
  charity's `charges_enabled` / `payouts_enabled` in sync.

## Run locally

```bash
cd backend/server
cp .env.example .env     # fill in DATABASE_URL + Stripe test keys + Firebase service account
npm install
npm run migrate          # create tables
npm run seed             # optional: demo data
npm run dev              # tsx watch on :4000
```

Point the app at it: `EXPO_PUBLIC_API_URL=http://localhost:4000` (and clear
`EXPO_PUBLIC_STATIC_DATA`). For webhooks in dev, use the Stripe CLI:
`stripe listen --forward-to localhost:4000/webhooks/stripe` and put the printed
`whsec_...` in `STRIPE_WEBHOOK_SECRET`.

## Deploy to Render

Easiest: **New → Blueprint** and point at this repo — [`render.yaml`](./render.yaml)
creates the web service + Postgres and prompts for the secret env vars.

Manual (Web Service):
- Root Directory: `backend/server`
- Build: `npm install`  ·  Pre-Deploy: `npm run migrate`  ·  Start: `npm start`
- Health Check Path: `/health`
- Add a Render Postgres and wire `DATABASE_URL` to it.
- Set the secrets: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
  `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (see `.env.example`).

Then in the Stripe dashboard (test mode): enable **Connect (Express)**, add a
webhook endpoint `https://<service>.onrender.com/webhooks/stripe` for
`payment_intent.succeeded` and `payment_intent.payment_failed`, and copy its
signing secret into `STRIPE_WEBHOOK_SECRET`. Add a second endpoint at the same URL
that listens to events on **connected accounts**, for `account.updated`, and copy
its secret into `STRIPE_CONNECT_WEBHOOK_SECRET`.

> Render's free Postgres expires after ~30 days — fine for a test run; upgrade
> before relying on it.

## Follow-ups to make it production

- Charity membership table (who may onboard/manage which charity) instead of the
  role-only check in `connect.ts`.
- Implement `withdrawals` payout via Stripe Transfer + payout webhooks.
- Build the remaining openapi surface (feed, posts, stories, DMs, notifications).
- Rate limiting + idempotency keys (Render Key Value / Redis).
- Switch Stripe to live keys only after the full flow is verified in test mode.
