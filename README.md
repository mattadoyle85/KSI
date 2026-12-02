# KSI App (rebuilt from blueprint)

A fresh, **owned** Expo / React Native project reconstructed from the KSI 2.0.0
app bundle. The original shipped as compiled Hermes bytecode (not editable
source), so this is a clean scaffold that mirrors the original's structure,
routing, theme, fonts and backend surface — ready for you to rebrand, flesh out,
and point at your own backend.

See **[BLUEPRINT.md](./BLUEPRINT.md)** for the full teardown of the original app.

## What's here

```
app/                 expo-router screens (auth, tabs, deep-link detail routes)
src/theme/           colors + fonts (single source of truth for rebranding)
src/lib/             env config, REST client + endpoint map, STOMP client, auth, storage
assets/              icon/splash placeholders (from the original — replace these)
assets/reference-from-apk/   original launcher art, for reference
app.config.ts        app identity, plugins, deep links (env-driven)
tailwind.config.js   brand palette (NativeWind)
.env.example         all backend/service config — copy to .env
```

## Setup

> Requires Node 18+. A real device/simulator build needs Xcode (iOS) or Android
> Studio; `npx expo start` + Expo Go works for quick JS iteration (native modules
> like Vision Camera / Stripe need a dev build).

```bash
cd ksi-app
cp .env.example .env            # then edit .env with your own values
npm install
```

Install the SDK-matched native + managed packages (Expo pins correct versions):

```bash
npx expo install expo-router expo-status-bar expo-splash-screen expo-font expo-secure-store expo-web-browser expo-image expo-image-picker expo-media-library expo-video expo-notifications expo-apple-authentication expo-build-properties react react-native react-native-reanimated react-native-worklets react-native-gesture-handler react-native-screens react-native-safe-area-context react-native-svg react-native-mmkv react-native-vision-camera @stripe/stripe-react-native @react-native-google-signin/google-signin
```

Then the non-native libraries:

```bash
npm install nativewind tailwindcss @stomp/stompjs @expo-google-fonts/figtree @expo-google-fonts/young-serif @expo-google-fonts/jetbrains-mono @expo-google-fonts/material-symbols
```

## Run

```bash
npx expo start
```

For the native modules (camera, Stripe, MMKV) build a dev client:

```bash
npx expo run:ios      # or: npx expo run:android
```

## Rebranding (the whole point)

1. **Name / ids / links:** `app.config.ts` (or set `EXPO_PUBLIC_*` in `.env`).
2. **Colors:** `tailwind.config.js` + `src/theme/colors.ts` (keep them in sync).
3. **Fonts:** `src/theme/fonts.ts` — swap the `@expo-google-fonts/*` packages.
4. **Icon / splash:** replace the PNGs in `assets/` (`icon.png`,
   `icon-foreground.png`, `icon-background.png`, `splash-icon.png`,
   `notification-icon.png`).

## Connecting your database / backend

Nothing talks to a server directly from screen code — it all goes through
`src/lib/api.ts` (REST) and `src/lib/ws.ts` (STOMP). Point them at your own
infrastructure by setting `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_WS_URL` in
`.env`. The endpoint/destination maps document the shape the original backend
exposed (see BLUEPRINT.md) so you can build a compatible server.

## Status

This is a **running skeleton**: it boots, loads fonts/theme, gates on auth, and
navigates the full route tree. Every screen body is a labelled placeholder —
rebuild each one against the live original app (for visual reference) and your
backend. Auth, payments, live streaming and camera are stubbed with the right
packages wired in.
