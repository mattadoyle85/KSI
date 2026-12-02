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

async function request<T>(
  path: string,
  init: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = init;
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
