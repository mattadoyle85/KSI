/**
 * Typed, centralized access to runtime config. Everything the app talks to is
 * read from EXPO_PUBLIC_* env vars (see .env.example) so swapping backends /
 * databases is a config change, never a code change.
 */
const DEFAULT_API = "https://api.your-domain.org";
/**
 * Baked real-data snapshot. When set (e.g. "/KSI/api-snapshot"), GET requests
 * resolve from static JSON captured off the real seeded backend instead of a
 * live host — this is how the public Pages demo shows real data with no server.
 * Writes stay optimistic (see src/lib/api.ts). Empty string = live backend.
 */
const STATIC_DATA = process.env.EXPO_PUBLIC_STATIC_DATA ?? "";

export const env = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API,
  /**
   * True when a real API URL is configured (not the placeholder). Giving /
   * charity / account calls route to it even when the feed is served from the
   * baked snapshot, so donations hit real campaigns + Stripe Connect.
   */
  apiConfigured: (process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API) !== DEFAULT_API,
  wsUrl: process.env.EXPO_PUBLIC_WS_URL ?? "wss://api.your-domain.org/ws",
  /** Baked snapshot base path, or "" for a live backend. */
  staticData: STATIC_DATA,
  /** True once a real backend URL has been configured (not the placeholder). */
  hasBackend: (process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API) !== DEFAULT_API || !!STATIC_DATA,
  /**
   * Bundled sample content (made-up people, campaigns, streams, totals) may only
   * show when no real API is configured. With one, screens must show real data
   * or an empty/error state: never a made-up campaign someone might give to.
   */
  sampleContent: (process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API) === DEFAULT_API,
  /** Demo/test build: auto sign-in + sample data even in a production export. */
  demo: process.env.EXPO_PUBLIC_DEMO === "1",
  appName: process.env.EXPO_PUBLIC_APP_NAME ?? "KSI",
  deepLinkHost: process.env.EXPO_PUBLIC_DEEP_LINK_HOST ?? "app.your-domain.org",
  stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "",
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "",
  /**
   * Firebase client config (public by design — ships in the app). Paste the
   * values from the Firebase console → Project settings → Your apps → Web.
   * When apiKey is set, the app signs in with Firebase and sends the Firebase
   * ID token as the Bearer; otherwise the demo/guest flow is used.
   */
  firebase: {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "",
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "",
  },
  firebaseEnabled: !!process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
} as const;
