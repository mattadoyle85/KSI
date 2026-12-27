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
- [ ] `EXPO_PUBLIC_GOOGLE_AUTH` = `1` — only once Google is enabled in Firebase →
      Authentication → Sign-in method, **and** the site's domain
      (`mattadoyle85.github.io`) is listed under Authentication → Settings →
      Authorized domains. Leave unset and the button says "Coming soon". The phone
      apps also need `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (and, on iOS,
      `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`).
- [ ] `EXPO_PUBLIC_APPLE_AUTH` = `1` — only once Apple is fully set up in Firebase
      (the web needs a Services ID and key). Leave unset for "Coming soon". Never
      offered on Android.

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
"Go live" camera broadcast depends on it.

**The code is already complete** — backend live-input creation
(`backend/server/src/routes/streams.ts` + `lib/cloudflareStream.ts`), the webhook
verifier (`POST /webhooks/cloudflare-stream`), viewer playback, and the native
WHIP camera publisher (`src/features/live/broadcast.native.ts`, over
`react-native-webrtc`). It all stays dormant until the four env vars below are
set (that flips `cloudflareStreamConfigured` / `canBroadcast` true). So turning
it on is **pure configuration** — no code to write.

Key facts:

| Thing | Value |
|---|---|
| Cloudflare login | `matt@heyzoe.com` |
| KSI account | **KSI** — account ID `e775833c5ddae4c3ef5d1dced90f28be` |
| Stream webhook path | `POST /webhooks/cloudflare-stream` → `https://ksi-server.onrender.com/webhooks/cloudflare-stream` |
| Reference (already done) | **Hey Zoe** account, subdomain `customer-9urt8kfw9b0x2a44` |

> As of 2026-12-18 the KSI account's Stream API returns **403** — Stream isn't
> enabled on that account yet. Step 1 fixes that. (Account IDs are *not* secrets;
> the API token and webhook secret *are* — paste them straight into Render.)

Do all of this in the Cloudflare dashboard (switch to the **KSI** account) and
Render:

1. [ ] **Enable Stream** — Cloudflare dashboard → **KSI** account → **Stream** →
       turn it on (pay-as-you-go; usage-based).
2. [ ] `CLOUDFLARE_ACCOUNT_ID` = `e775833c5ddae4c3ef5d1dced90f28be` *(not secret)*.
3. [ ] `CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN` — once Stream's on, the Stream
       dashboard shows `customer-XXXXXX.cloudflarestream.com`; use the
       `customer-XXXXXX` part.
4. [ ] `CLOUDFLARE_STREAM_API_TOKEN` *(secret)* — My Profile → API Tokens →
       Create → Custom → permission **Account › Stream › Edit**, scoped to the
       **KSI** account. Paste into Render.
5. [ ] `CLOUDFLARE_STREAM_WEBHOOK_SECRET` *(secret)* — Stream → Settings →
       Webhooks → add `https://ksi-server.onrender.com/webhooks/cloudflare-stream`;
       copy the signing secret into Render.
6. [ ] Render `ksi-server` → **Environment** → set the four values above → save
       (redeploys). Live viewing **and** the camera broadcaster go live.
7. [ ] **Test on a physical device** (the camera publisher is native-only): Go
       live → it creates a Cloudflare live input and WHIP-publishes; a second
       device/viewer sees the HLS feed.

> **Device-test caveat:** `broadcast.native.ts` currently configures only
> Cloudflare's STUN server (`stun:stun.cloudflare.com:3478`). If publishing fails
> on a strict/cellular network, add TURN credentials there — a small follow-up,
> not a blocker.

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
