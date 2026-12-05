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
  wsUrl: process.env.EXPO_PUBLIC_WS_URL ?? "wss://api.your-domain.org/ws",
  /** Baked snapshot base path, or "" for a live backend. */
  staticData: STATIC_DATA,
  /** True once a real backend URL has been configured (not the placeholder). */
  hasBackend: (process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API) !== DEFAULT_API || !!STATIC_DATA,
  /** Demo/test build: auto sign-in + sample data even in a production export. */
  demo: process.env.EXPO_PUBLIC_DEMO === "1",
  appName: process.env.EXPO_PUBLIC_APP_NAME ?? "KSI",
  deepLinkHost: process.env.EXPO_PUBLIC_DEEP_LINK_HOST ?? "app.your-domain.org",
  stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "",
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "",
} as const;
