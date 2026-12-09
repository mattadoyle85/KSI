# Building KSI for iOS & Android

The app is Expo (SDK 57), so native builds go through **EAS Build** — no Xcode/
Android Studio project to maintain. `app.config.ts` + `eas.json` are already set
up; what's left needs **your** accounts (Expo, Apple, Google).

## Accounts you need (one-time)

| For | Account |
|---|---|
| Builds + OTA | **Expo / EAS** (free tier to start) — under KSI ownership |
| iOS + "Sign in with Apple" | **Apple Developer Program** — $99/yr |
| Android store | **Google Play Console** — $25 one-time |
| Auth / push / storage | **Firebase** (`ksi-app-6ed14`) — already created |

Install the CLI once: `npm i -g eas-cli` (or use `npx eas-cli`).

## One-time project setup

```bash
cd ksi-app
eas login                      # your Expo account
eas init                       # creates the EAS project, writes its id
```

Confirm the **bundle id** first — it's permanent. Default is `org.kingdomseed.app`
(`app.config.ts` / `EXPO_PUBLIC_BUNDLE_ID`); change it before any store build.

### Firebase native files (for real auth/push)

Download from the Firebase console (`ksi-app-6ed14` → Project settings → Your apps):
- **iOS app** → `GoogleService-Info.plist`
- **Android app** → `google-services.json`

Put them in the repo root (they're git-ignored) and point the env at them:

```bash
# .env (not committed)
GOOGLE_SERVICES_PLIST=./GoogleService-Info.plist
GOOGLE_SERVICES_JSON=./google-services.json
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=...     # from Firebase Auth → Google provider
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=...
```

Enable the sign-in providers in Firebase → Authentication (Google, Apple, email).
Register the iOS bundle id and Android package (+ SHA-1 from EAS credentials) in
the Firebase apps so Google Sign-In works.

> Builds compile **without** these files — useful to see the UI on a device
> now — but sign-in won't work until they're in place.

## Build

```bash
# Dev client (install on a device/simulator, live-reload JS)
eas build --profile development --platform ios
eas build --profile development --platform android

# Internal preview (shareable iOS simulator build / Android APK)
eas build --profile preview --platform all

# Production (App Store / Play Store binaries)
eas build --profile production --platform all
```

EAS prompts for Apple/Google credentials on the first iOS/Android build and
manages signing for you. Profiles are in `eas.json`.

## Submit to the stores

```bash
eas submit --profile production --platform ios       # App Store Connect
eas submit --profile production --platform android    # Play Console
```

## Over-the-air JS updates (after a store build)

```bash
eas update --branch production --message "…"          # ships JS/asset changes
```

## Notes

- The web build (what's on the demo site) and native builds share the same
  codebase — React Native Web for web, native for iOS/Android.
- Associated domains / app links use `app.kingdomseedinternational.org`; they
  verify only once that domain serves `apple-app-site-association` and
  `assetlinks.json` (a later hosting/DNS step).
- Point the app at a backend with `EXPO_PUBLIC_API_URL` (the local mock, then
  the real server). See `backend/README.md`.
