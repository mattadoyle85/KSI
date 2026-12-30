// Centralised, validated environment config. Fail fast on boot if a required
// secret is missing rather than erroring deep inside a request.

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

function optional(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

// Firebase private keys are stored with literal "\n" — restore real newlines.
function normalizeKey(v: string): string {
  return v.includes("\\n") ? v.replace(/\\n/g, "\n") : v;
}

// Firebase Hosting serves the admin console on BOTH of these domains for the
// same project, so the browser's origin can be either one depending on which
// URL the admin opened. Always trust both for CORS, independent of APP_ORIGIN,
// so a misconfigured env var can't lock the console out again.
const ALWAYS_ALLOWED_ORIGINS = [
  "https://ksi-app-6ed14.web.app",
  "https://ksi-app-6ed14.firebaseapp.com",
];

function parseOrigins(name: string, fallback: string): string[] {
  const configured = optional(name, fallback)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set([...configured, ...ALWAYS_ALLOWED_ORIGINS]));
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  // Expo web dev (:8081) + admin console Vite dev (:5173). Production origins
  // (the deployed app + admin console) are supplied via APP_ORIGIN (comma-sep).
  // Both Firebase Hosting domains are always allowed on top of these (see
  // ALWAYS_ALLOWED_ORIGINS) so the admin console works from either URL.
  appOrigins: parseOrigins("APP_ORIGIN", "http://localhost:8081,http://localhost:5173"),

  databaseUrl: required("DATABASE_URL"),

  stripeSecretKey: required("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: required("STRIPE_WEBHOOK_SECRET"),
  // API version used for Stripe ephemeral keys (the mobile PaymentSheet reads
  // the Customer with it). Should match what @stripe/stripe-react-native expects;
  // overridable if the SDK bumps it.
  stripeApiVersion: optional("STRIPE_API_VERSION", "2024-06-20"),
  // Signing secret of the second Stripe endpoint, the one that listens to
  // connected accounts (v1 account.updated). Optional so the server boots without it.
  stripeConnectWebhookSecret: optional("STRIPE_CONNECT_WEBHOOK_SECRET", ""),
  // Signing secret of a v2 (thin-event) destination, "Your account" scope, that
  // delivers v2.core.account capability-status updates for connected accounts.
  // Optional: without it, readiness still syncs via the /stripe-connect/status
  // poll and any v1 account.updated event.
  stripeConnectV2WebhookSecret: optional("STRIPE_CONNECT_V2_WEBHOOK_SECRET", ""),
  // KSI keeps a 1% platform fee (100 bps). Overridable via PLATFORM_FEE_BPS.
  platformFeeBps: Number(optional("PLATFORM_FEE_BPS", "100")),
  connectReturnUrl: optional("STRIPE_CONNECT_RETURN_URL", "https://ksi-app-6ed14.web.app/connect/return"),
  connectRefreshUrl: optional("STRIPE_CONNECT_REFRESH_URL", "https://ksi-app-6ed14.web.app/connect/refresh"),
  // Public base URL of the web app, used to build links in emails (e.g. the org
  // dashboard where an owner finishes payout setup). Defaults to the deployed app.
  appWebUrl: optional("APP_WEB_URL", "https://ksi-app-6ed14.web.app"),

  // Transactional email (Postmark). All optional so the server boots and runs
  // without them — sendEmail() no-ops with a logged warning until both the
  // Postmark server token AND a from-address are set (see lib/email.ts). Set
  // these on Render to turn email on; no redeploy of code is needed.
  email: {
    postmarkServerToken: optional("POSTMARK_SERVER_TOKEN", ""),
    // A verified Sender Signature / domain address, e.g.
    // "KSI <no-reply@kingdomseedinternational.org>".
    from: optional("EMAIL_FROM", ""),
    messageStream: optional("POSTMARK_MESSAGE_STREAM", "outbound"),
  },

  firebase: {
    projectId: required("FIREBASE_PROJECT_ID"),
    clientEmail: required("FIREBASE_CLIENT_EMAIL"),
    privateKey: normalizeKey(required("FIREBASE_PRIVATE_KEY")),
  },

  // Media (images/video) lives in Firebase Storage (Google Cloud Storage), not
  // in Postgres. The DB stores only the object key; the bytes + CDN are the
  // bucket's job. Defaults to the project's default bucket.
  storageBucket: optional(
    "FIREBASE_STORAGE_BUCKET",
    `${process.env.FIREBASE_PROJECT_ID ?? "ksi-app-6ed14"}.firebasestorage.app`
  ),

  // Live video (Cloudflare Stream). All optional — the server boots and runs
  // without them; go-live just won't create a real live input until they're set.
  cloudflare: {
    accountId: optional("CLOUDFLARE_ACCOUNT_ID", ""),
    streamApiToken: optional("CLOUDFLARE_STREAM_API_TOKEN", ""),
    // The account's Stream customer subdomain, e.g. "customer-m033z5x00ks6nunl"
    // (Dashboard → Stream). Used to build the HLS manifest URL.
    streamCustomerSubdomain: optional("CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN", ""),
    streamWebhookSecret: optional("CLOUDFLARE_STREAM_WEBHOOK_SECRET", ""),
  },

  adminEmails: optional("ADMIN_EMAILS", "shawnleege@gmail.com,matt@buildarray.com")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  // "1" makes admins and moderators sign in with a second factor. Off by default.
  adminSecondStepRequired: optional("ADMIN_SECOND_STEP_REQUIRED", "") === "1",

  isProd: process.env.NODE_ENV === "production",
};

export type Env = typeof env;
