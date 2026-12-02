/**
 * Typed, centralized access to runtime config. Everything the app talks to is
 * read from EXPO_PUBLIC_* env vars (see .env.example) so swapping backends /
 * databases is a config change, never a code change.
 */
const DEFAULT_API = "https://api.your-domain.org";

export const env = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API,
  wsUrl: process.env.EXPO_PUBLIC_WS_URL ?? "wss://api.your-domain.org/ws",
  /** True once a real backend URL has been configured (not the placeholder). */
  hasBackend: (process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API) !== DEFAULT_API,
  /** Demo/test build: auto sign-in + sample data even in a production export. */
  demo: process.env.EXPO_PUBLIC_DEMO === "1",
  appName: process.env.EXPO_PUBLIC_APP_NAME ?? "KSI",
  deepLinkHost: process.env.EXPO_PUBLIC_DEEP_LINK_HOST ?? "app.your-domain.org",
  stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "",
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "",
} as const;
