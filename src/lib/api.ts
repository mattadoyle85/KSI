/**
 * Minimal REST client for the app backend.
 *
 * The endpoint map below was recovered from the KSI 2.0.0 bundle's string table
 * (see BLUEPRINT.md → "API surface"). It documents the shape of the original
 * backend so you can build a compatible server, or repoint to your own by
 * setting EXPO_PUBLIC_API_URL. Response types are intentionally loose — fill
 * them in as you implement each screen against your backend.
 */
import { env } from "./env";
import { tokenStore } from "./storage";

export class ApiError extends Error {
  constructor(public status: number, public body: unknown) {
    super(`API ${status}`);
  }
}

/**
 * Baked-snapshot resolver (public demo, no live server). GET requests resolve
 * from static JSON captured off the real seeded backend; anything not captured
 * rejects, so hooks fall back to sample data exactly as they do offline. Writes
 * stay client-side: `donate` echoes success so the give flow completes; every
 * other write returns a promise that never settles, leaving the optimistic UI
 * in place without a server round-trip (nothing reverts).
 */
let snapshotIndex: Promise<Record<string, string>> | null = null;
function loadSnapshotIndex() {
  if (!snapshotIndex) {
    snapshotIndex = fetch(`${env.staticData}/manifest.json`)
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
  }
  return snapshotIndex;
}

async function staticRequest<T>(path: string, method: string, body?: BodyInit | null): Promise<T> {
  if (method === "GET") {
    const idx = await loadSnapshotIndex();
    const file = idx[path];
    if (!file) throw new ApiError(404, { static: true, path });
    const res = await fetch(`${env.staticData}/${file}`);
    if (!res.ok) throw new ApiError(res.status, null);
    return (await res.json()) as T;
  }
  if (path.endsWith("/donate")) {
    const b = typeof body === "string" ? safeJson(body) : {};
    const amountCents = (b && typeof b === "object" && "amountCents" in b ? (b as any).amountCents : 0) || 0;
    return {
      status: "succeeded",
      chargedCents: amountCents,
      feeCents: 0,
      donation: { id: "d_demo", amount: amountCents / 100, status: "succeeded" },
    } as T;
  }
  // Other writes: keep the optimistic UI; never resolve, never reject.
  return new Promise<T>(() => {});
}

// Paths for the giving / charity / account subsystem. In a hybrid build (baked
// feed + real backend) these go to the live API so donations target real
// campaigns and run through Stripe Connect; everything else stays static.
const LIVE_BACKEND_PREFIXES = ["/campaigns", "/charities", "/users", "/media", "/posts", "/feed", "/stories", "/notifications", "/conversations", "/streams", "/stripe-connect", "/withdrawals", "/payouts"];
function isLiveBackendPath(path: string): boolean {
  if (path.endsWith("/donate")) return true;
  return LIVE_BACKEND_PREFIXES.some(
    (p) => path === p || path.startsWith(p + "/") || path.startsWith(p + "?")
  );
}

async function request<T>(
  path: string,
  init: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = init;
  // Baked-snapshot demo: serve reads statically — UNLESS a real backend is
  // configured and this is a giving/charity/account path, which must go live.
  if (env.staticData && !(env.apiConfigured && isLiveBackendPath(path))) {
    return staticRequest<T>(path, (rest.method ?? "GET").toUpperCase(), rest.body ?? null);
  }
  const token = auth ? tokenStore.get() : null;
  const res = await fetch(`${env.apiUrl}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  const text = await res.text();
  const body = text ? safeJson(text) : null;
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

function safeJson(t: string) {
  try {
    return JSON.parse(t);
  } catch {
    return t;
  }
}

export const api = {
  get: <T>(p: string) => request<T>(p, { method: "GET" }),
  post: <T>(p: string, b?: unknown) =>
    request<T>(p, { method: "POST", body: b ? JSON.stringify(b) : undefined }),
  patch: <T>(p: string, b?: unknown) =>
    request<T>(p, { method: "PATCH", body: b ? JSON.stringify(b) : undefined }),
  /** POST a file's bytes as the request body, rather than JSON. */
  upload: <T>(p: string, file: Blob, contentType: string) =>
    request<T>(p, { method: "POST", body: file, headers: { "Content-Type": contentType } }),
  del: <T>(p: string) => request<T>(p, { method: "DELETE" }),
};

/**
 * Endpoint map reconstructed from the original bundle. Grouped by feature.
 * (Paths are best-effort from the Hermes string table — verify each against
 * your own backend as you wire screens up.)
 */
export const endpoints = {
  auth: {
    me: "/users/me",
    changePasswordConfirm: "/auth/change-password/confirm",
  },
  feed: {
    // Home feed, paginated. Adjust query params to match your backend.
    home: (cursor?: string) =>
      `/feed${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    stories: "/stories",
  },
  users: {
    interests: "/users/me/interests",
    deleteContent: "/users/me/deleteContent",
    exportDonations: "/users/me/export/donations.csv",
    byId: (userId: string) => `/users/${userId}`,
    media: (userId: string) => `/user/media/${userId}`,
  },
  campaigns: {
    categories: "/campaigns/category",
    byId: (id: string) => `/campaigns/${id}`,
  },
  charities: {
    apply: "/charities/apply",
    documentUpload: "/charities/apply/document-upload",
    document: (id: string) => `/charities/${id}/document`,
    byId: (id: string) => `/charities/${id}`,
  },
  streams: {
    myStream: "/public/streams/my-stream",
    viewers: (id: string) => `/streams/${id}/viewers`,
    viewerHeartbeat: (id: string) => `/streams/${id}/viewer/heartbeat`,
    viewerLeave: (id: string) => `/streams/${id}/viewer/leave`,
    stats: (id: string) => `/streams/${id}/stats`,
  },
  prayers: {
    list: "/prayers",
    comments: (id: string) => `/prayers/${id}/comments`,
  },
  achievements: { list: "/achievements" },
  notifications: {
    list: "/notifications",
    unreadCount: "/notifications/unread-count",
    readAll: "/notifications/read-all",
    emailPreferences: "/notifications/email-preferences",
  },
  payments: {
    stripeConnect: "/stripe-connect",
    stripeConnectStatus: "/stripe-connect/status",
    payoutMethods: "/payouts/methods",
    withdrawalsBalance: "/withdrawals/balance",
    withdrawalsRequest: "/withdrawals/request",
  },
  push: { updateDeviceToken: "/api/v2/push/updateDeviceToken" },
  // Admin / moderation surface (role-gated on the server):
  admin: {
    moderationPendingCount: "/admin/moderation/pending-count",
    videoModerationPending: "/admin/video-moderation/pending",
    charitiesApply: "/admin/charities/apply",
    withdrawalsPending: "/withdrawals/admin/pending",
    withdrawalsAll: "/withdrawals/admin/all",
    charityApprove: "/withdrawals/admin/charity/approve",
    chatBan: "/chat/ban",
  },
} as const;
