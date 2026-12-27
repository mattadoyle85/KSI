# Firebase Authentication

The app signs in with **Firebase Auth** (Google, Apple, email/password) and
sends the Firebase **ID token** as the `Authorization: Bearer` header. The
backend verifies that token with the Firebase Admin SDK (see `BACKEND_PLAN.md`
§3). Project: **`ksi-app-6ed14`**.

## What's wired (code)

- `src/lib/firebase.ts` / `firebase.native.ts` — initialize Firebase; native
  persists the session with AsyncStorage. Returns null until config is set.
- `src/lib/providers.ts` / `providers.native.ts` — Google/Apple sign-in (web
  uses Firebase popups; native uses the Google/Apple SDKs). The split keeps the
  native SDKs out of the web bundle.
- `src/lib/firebaseAuth.ts` — `google()`, `apple()`, `email()`, `register()`,
  `signOut()`.
- `src/lib/auth.tsx` — when configured, `onIdTokenChanged` syncs the stored
  Bearer + user on sign-in / refresh / sign-out, replacing the demo auto-login.
- Screens `app/(auth)/index.tsx`, `login.tsx`, `register.tsx` call the above.

**Guarded:** with no `EXPO_PUBLIC_FIREBASE_API_KEY`, everything behaves exactly
as before (demo/guest), so the Pages demo is unaffected.

## To turn it on (your steps)

1. **Paste the web config** into `.env` (console → Project settings → General →
   Your apps → Web):
   ```
   EXPO_PUBLIC_FIREBASE_API_KEY=...
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=ksi-app-6ed14.firebaseapp.com
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=ksi-app-6ed14
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=ksi-app-6ed14.firebasestorage.app
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
   EXPO_PUBLIC_FIREBASE_APP_ID=...
   ```
2. **Enable providers** in console → Authentication → Sign-in method:
   Email/Password, Google, Apple.
3. **Google Sign-In (native):** add `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (and iOS
   client id) from the Google provider's config, and register the iOS bundle id
   / Android package (+ SHA-1 from `eas credentials`) under the Firebase apps.
4. **Apple Sign-In:** enable the Apple provider and configure the Services ID /
   key for web; native uses the entitlement already set in `app.config.ts`.
5. **Switch each button on** when you build, once its provider is live:
   `EXPO_PUBLIC_GOOGLE_AUTH=1` and `EXPO_PUBLIC_APPLE_AUTH=1`. Until then the
   buttons say "Coming soon".
6. **Native push/auth files:** `google-services.json` / `GoogleService-Info.plist`
   per `NATIVE_BUILDS.md` (git-ignored).

Until the backend verifies ID tokens, a signed-in user falls back to the
Firebase profile (uid/name/email) if `/users/me` isn't reachable.
