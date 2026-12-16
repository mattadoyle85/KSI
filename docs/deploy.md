# KSI — Deploy & Go-Live Checklist

Everything needed to take the backend live on Render and point the app at it.
Work top to bottom; each `[ ]` is one action. Nothing here needs code changes —
it's all configuration in Render, Stripe, and Firebase.

> **Secrets rule:** secret values live in KSI's password manager and get pasted
> straight into Render/Firebase — never into code, email, chat, or this file.
> The Firebase **web** API key (shipped in the app) is *public* and fine in app
> config; the Firebase **service-account private key** and all Stripe **secret**
> keys (`sk_…`) are secrets.

Key facts this checklist relies on:

| Thing | Value |
|---|---|
| Render web service | `ksi-server` (plan `starter`) |
| Render database | `ksi-db` (plan `basic-256mb`) |
| Blueprint file | `backend/server/render.yaml` |
| Health check | `GET /health` |
| Stripe webhook path | `POST /webhooks/stripe` |
| Expected backend URL | `https://ksi-server.onrender.com` |
| Admin allowlist | `shawnleege@gmail.com`, `matt@buildarray.com` |
| Rollback (old site) IP | `54.163.158.91` |

---

## 1. Render — create the services from the Blueprint

- [ ] Log in to Render (the account that owns KSI's infra).
- [ ] **New → Blueprint**, connect the `mattadoyle85/KSI` GitHub repo.
- [ ] Set **Blueprint Path** to `backend/server/render.yaml`.
- [ ] Apply. Render creates the `ksi-server` web service and the `ksi-db`
      Postgres database. `DATABASE_URL` is wired automatically from `ksi-db`.

The Blueprint already sets `NODE_ENV`, `PLATFORM_FEE_BPS`, the Stripe Connect
URLs, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `APP_ORIGIN`, and
`ADMIN_EMAILS`. You only need to fill in the four secrets below.

## 2. Render — paste the four secrets

In `ksi-server` → **Environment**, set these (they're declared `sync: false`, so
Render will prompt for them):

- [ ] `STRIPE_SECRET_KEY` — the `sk_…` key from Stripe (see §5). **Blocked on
      Stripe account access.**
- [ ] `STRIPE_WEBHOOK_SECRET` — set to `whsec_placeholder` **for now** so the
      server can boot. You'll replace it in §6 once the webhook exists.
- [ ] `FIREBASE_CLIENT_EMAIL` — from the service-account JSON (Firebase console →
      Project settings → Service accounts → Generate new private key).
- [ ] `FIREBASE_PRIVATE_KEY` — the `private_key` from that same JSON. Paste it
      **with `\n` escapes, wrapped in double quotes** (the server restores real
      newlines). Delete the downloaded JSON afterwards; keep it in the password
      manager.

## 3. Render — first deploy & health check

- [ ] Trigger the deploy. The `preDeployCommand` (`npm run migrate`) applies
      `backend/schema.sql` to the fresh database on first boot.
- [ ] Confirm it's live: open `https://ksi-server.onrender.com/health` → should
      return `{ "ok": true, "service": "ksi-server", ... }`.
- [ ] Note the real service URL (usually `https://ksi-server.onrender.com`; copy
      whatever Render shows).

## 4. Firebase — enable Storage & billing

Image/video upload writes to Firebase Storage via signed URLs.

- [ ] Firebase console → **Storage** → enable it (bucket
      `ksi-app-6ed14.firebasestorage.app`).
- [ ] Upgrade the project to the **Blaze** (pay-as-you-go) plan if not already —
      Storage signed-URL writes need it.

## 5. Stripe — get the keys

- [ ] Log in to the client's Stripe account.
- [ ] **Developers → API keys**: copy the **Secret key** (`sk_…`) → paste into
      Render `STRIPE_SECRET_KEY` (§2). Start with **test** keys if you want a dry
      run first.
- [ ] Copy the **Publishable key** (`pk_…`) → this goes in the **app** config,
      not Render (see §7).

## 6. Stripe — create the webhook, then replace the placeholder

Do this **after** §3 (you need the live URL first).

- [ ] Stripe **Developers → Webhooks → Add endpoint**.
- [ ] Endpoint URL: `https://ksi-server.onrender.com/webhooks/stripe`.
- [ ] Listen to events on **your account**: `payment_intent.succeeded` and
      `payment_intent.payment_failed`.
- [ ] Copy the endpoint's **Signing secret** (`whsec_…`).
- [ ] Render `ksi-server` → Environment → set `STRIPE_WEBHOOK_SECRET` to that
      real value (replacing `whsec_placeholder`). Save → Render redeploys.
- [ ] Add a **second endpoint** with the same URL that listens to events on
      **connected accounts**, for `account.updated`. Set its signing secret as
      `STRIPE_CONNECT_WEBHOOK_SECRET` in Render. Without it, charities that finish
      onboarding are never marked ready, and donations to them are refused.

## 7. App — point it at the live backend

Set these `EXPO_PUBLIC_*` env vars for the app build (and the web/Pages build):

- [ ] `EXPO_PUBLIC_API_URL` = `https://ksi-server.onrender.com`
- [ ] `EXPO_PUBLIC_WS_URL` = `wss://ksi-server.onrender.com/ws`
- [ ] `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` = the `pk_…` from §5
- [ ] Firebase web config (`EXPO_PUBLIC_FIREBASE_*`) — from Firebase console →
      Project settings → Your apps → Web. (These are public by design.)

## 8. Retire the stray service

- [ ] **Suspend** (not delete) the old standalone `KSI` Expo web service on
      Render. Suspend is reversible; keep it until Shawn confirms the new stack
      is good. Do **not** change domain nameservers or any email/DNS records.

## 9. Smoke test (hand back to Claude)

- [ ] Send Claude the **live backend URL** + a **fresh Firebase ID token** for an
      allowlisted account.
- [ ] Claude runs `npm run smoke` (`backend/server/src/scripts/smoke.ts`) across
      auth, posts, feed, DMs, streams, giving, media, and payouts — the first
      real end-to-end verification of PRs #77–#84.

---

## Optional, later — live video (Cloudflare Stream)

Not needed for launch. Live rooms, chat, and giving all work without it; only the
"Go live" camera broadcast depends on it. Two remaining pieces:

1. **Config** — add four **optional** env vars in Render (documented in
   `backend/server/.env.example`):
   - [ ] `CLOUDFLARE_ACCOUNT_ID`
   - [ ] `CLOUDFLARE_STREAM_API_TOKEN` (needs the `Stream:Edit` permission)
   - [ ] `CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN` (Dashboard → Stream, e.g.
         `customer-xxxxxxxx`)
   - [ ] `CLOUDFLARE_STREAM_WEBHOOK_SECRET` (returned when you create the Stream
         webhook; point it at `POST /webhooks/cloudflare-stream`)
2. **Native publisher** — the one remaining code task: push the phone camera to
   the ingest endpoint via `react-native-webrtc` (WHIP). Seam is stubbed at
   `src/features/live/broadcast.ts` (`TODO(live-video)`); needs a device to build
   and test.

---

## If something breaks

- **Rollback:** the previous site is reachable at `54.163.158.91` — point back to
  it if needed. Do not touch nameservers (`ns1`/`ns2.dns-parking.com`) or email
  records (MX/SPF/DKIM/DMARC) without Shawn's written OK.
- **Server won't boot:** check Render logs. A missing *required* env var
  (`DATABASE_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
  `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) throws
  on startup by design — that's the message to look for.
- **Webhook 400s in Stripe:** usually `STRIPE_WEBHOOK_SECRET` still set to the
  placeholder, or a value mismatch — re-copy the signing secret (§6).
