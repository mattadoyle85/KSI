# KSI 2.0.0 — Teardown Blueprint

Everything below was recovered from the distributed Android App Bundle
(`KSI_2.0.0_apkcube.apks`). The app logic shipped as **compiled Hermes v98
bytecode**, so this is reconstructed from the manifest, the Expo config assets,
the resource table, the native libraries, and the bundle's string table — **not**
from original source. Treat endpoint/route details as high-confidence but
worth verifying against the live app as you rebuild.

## Identity

| | |
|---|---|
| App name | KSI (Kingdom Seed International) |
| Android package | `org.kingdomseed.app` |
| iOS bundle id | `org.kingdomseed.app` |
| Version | 2.0.0 (versionCode 1001) |
| Deep-link host | `app.kingdomseedinternational.org` |
| Expo account (owner) | `antlers007` |
| EAS project id | `96fe7de4-280e-41da-8b9f-5a352e552ea1` |
| OTA updates | `https://u.expo.dev/96fe7de4-…` (channel: `preview`) |

## What the app is

A faith/charity social platform: user posts + stories, **fundraising campaigns**,
**charities**, **donations/prayers**, **live streaming + VOD**, realtime chat,
achievements, and **Stripe-based payouts/withdrawals** for creators/charities.
There is a role-gated **admin/moderation** surface (content + video moderation,
charity approval, chat bans).

## Stack

- **Expo SDK 57** / React Native, **Hermes** engine, New Architecture
- **expo-router** (file-based routing, typed routes) + deep links
- **NativeWind v4** (Tailwind) for styling
- **Firebase** (Cloud Messaging / auth plumbing) — project `kingdom-seed-international`
- **Google Sign-In** + **Apple Sign-In**
- **Stripe** (`@stripe/stripe-react-native`, Google Pay, Shop Pay ECE web bridge)
- **@stomp/stompjs** — STOMP over WebSocket for realtime
- **react-native-vision-camera** — camera / go-live capture
- **react-native-mmkv** (via Nitro) — local storage
- **expo-video**, **expo-image**, **expo-notifications**, **expo-secure-store**,
  **expo-image-picker**, **expo-media-library**, **react-native-reanimated**,
  **react-native-gesture-handler**, **react-native-screens**,
  **react-native-svg**, **react-native-safe-area-context**,
  **react-native-keyboard-controller**
- Native live-broadcast lib present (`libbroadcastcore.so`)

## Fonts (typography)

- **Figtree** 400/500/600/700/800 — UI
- **Young Serif** 400 — display / headings
- **JetBrains Mono** 500/600 — mono
- **Material Symbols** 400 — icon font

## Brand colors (recovered)

| Role | Hex |
|---|---|
| Primary green | `#1f7a4d` |
| Deep green | `#1d5c3c` |
| Darkest green (dark bg) | `#0f1a14` |
| App background (light) | `#fafbf7` |
| Gold (logo) | ~`#c9a227` / light `#e5c77a` |
| Indigo accent | `#3f4fa8` |
| Danger | `#d32f2f` |

Logo mark: a **gold-gradient tile with a white crown over "KS"** (serif). The
original raster is at `assets/reference-from-apk/original-icon.png`.

## Routes (expo-router)

Groups `(auth)` and `(tabs)` plus deep-linked detail routes:

```
/(auth)/login, /(auth)/register
/(tabs)/index (home feed), /discover, /live, /wallet, /profile
/campaign/[id]   (deep link /campaign/)
/charity/[id]    (deep link /charity/)
/live/[id]       (deep link /live/)   — live stream room
/vod/[id]        (deep link /vod/)    — recorded video
/p/[id]          (deep link /p/)      — post
/u/[userId]      (deep link /u/)      — public profile
```

## Backend — REST API surface

Base URL (original): `https://app.kingdomseedinternational.org/api`

Reconstructed endpoints (see `src/lib/api.ts` for the typed map):

- **Auth/users:** `/users/me`, `/users/me/interests`, `/users/me/deleteContent`,
  `/users/me/export/donations.csv`, `/users/{id}`, `/user/media/{id}`,
  `/auth/change-password/confirm`
- **Campaigns:** `/campaigns/category`, `/campaigns/{id}`
- **Charities:** `/charities/apply`, `/charities/{id}`
- **Streams:** `/public/streams/my-stream`, `/streams/{id}/viewers`,
  `/streams/{id}/viewer/heartbeat`, `/streams/{id}/viewer/leave`,
  `/streams/{id}/stats`
- **Prayers:** `/prayers`, `/prayers/{id}/comments`
- **Achievements:** `/achievements`
- **Notifications:** `/notifications`, `/notifications/unread-count`,
  `/notifications/read-all`, `/notifications/email-preferences`
- **Payments:** `/stripe-connect`, `/payouts/methods`, `/withdrawals/balance`,
  `/withdrawals/request`
- **Push:** `/api/v2/push/updateDeviceToken` (Expo push)
- **Admin/moderation:** `/admin/moderation/pending-count`,
  `/admin/video-moderation/pending`, `/withdrawals/admin/pending`,
  `/withdrawals/admin/all`, `/withdrawals/admin/charity/approve`, `/chat/ban`

## Backend — realtime (STOMP / WebSocket)

Endpoint (original): `wss://app.kingdomseedinternational.org/ws`
(a `/ws-ticket-check` handshake is referenced). Destinations:

- **SEND:** `/app/chat.send`, `/app/chat.delete`
- **SUBSCRIBE:** `/topic/stream/{id}` (stream chat), `/user/queue/notifications`,
  `/user/queue/moderation`, `/user/queue/errors`

## Firebase config (from the original — replace with your own project)

> Firebase client config is public-by-design (it ships in every app). These are
> the *original* values; you will swap in your own `google-services.json` /
> `GoogleService-Info.plist`.

- project id: `kingdom-seed-international`
- sender id: `162101091680`
- storage bucket: `kingdom-seed-international.firebasestorage.app`

## What you must stand up yourself (to "connect a new database")

The original data lives on the Kingdom Seed backend. To run an independent app
you need your own:

1. **Backend API** implementing the endpoints above (any stack) — set
   `EXPO_PUBLIC_API_URL`.
2. **STOMP broker** (e.g. Spring + SockJS/STOMP, or any STOMP server) — set
   `EXPO_PUBLIC_WS_URL`.
3. **Firebase project** (messaging + auth) — your own config files.
4. **Stripe account** (+ Connect for payouts) — your own keys.
5. **Live-streaming infrastructure** (ingest + playback) for the broadcast feature.
6. **EAS project** under your own Expo account for builds + OTA.

## Not recoverable from the APK

- The actual screen code / business logic (Hermes v98 bytecode).
- App-specific photography/illustrations (served from Expo's OTA asset CDN, not
  embedded) — e.g. onboarding backgrounds `field-baptism-800.webp`,
  `field-blankets-800.webp`.
- Server-side code, database schema, Stripe/Firebase secrets.
