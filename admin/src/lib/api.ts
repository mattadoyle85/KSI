// HTTP client for the KSI Postgres backend's /admin API. The console authenticates
// with the signed-in admin's Firebase ID token (Bearer); the backend verifies it,
// upserts the user and gates /admin/* with requireAdmin (founders with a verified
// email are promoted to role 'admin'). This replaces the old direct-to-Firestore data layer so the admin
// console and the app read/write ONE dataset (Postgres).
import { auth } from "@/lib/firebase";

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  /** Machine-readable reason, when the backend sends one (e.g. "second_factor_required"). */
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export const SECOND_STEP_PATH = "/admin/second-step";

let refusalListener: ((code: string) => void) | null = null;

/**
 * Hear about any admin call refused (403) with a reason code, so the gate can put
 * up the right screen mid-session. The second-step check itself isn't reported:
 * its caller handles the answer. Returns an unsubscribe.
 */
export function onRefusal(listener: (code: string) => void): () => void {
  refusalListener = listener;
  return () => {
    if (refusalListener === listener) refusalListener = null;
  };
}

async function buildHeaders(hasBody: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (hasBody) headers["Content-Type"] = "application/json";
  const user = auth.currentUser;
  if (user) headers["Authorization"] = `Bearer ${await user.getIdToken()}`;
  return headers;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (!BASE) {
    throw new ApiError(0, "The console isn't pointed at a backend yet (VITE_API_URL is unset).");
  }
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: await buildHeaders(body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the backend. It may not be deployed yet.");
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status}).`;
    let code: string | undefined;
    try {
      const j = await res.json();
      if (j?.error) msg = String(j.error);
      if (typeof j?.code === "string") code = j.code;
    } catch {
      /* non-JSON error body */
    }
    if (res.status === 401) {
      msg = "Your admin sign-in isn't authorized on the backend.";
    }
    if (res.status === 403 && code && path !== SECOND_STEP_PATH) refusalListener?.(code);
    throw new ApiError(res.status, msg, code);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  del: <T>(path: string) => request<T>("DELETE", path),
};

/**
 * Set (or provision) an admin's login password. The backend restricts the
 * target to the configured admin accounts and marks the login email verified.
 * `created` is true when a brand-new login was provisioned.
 */
export function setAdminPassword(email: string, password: string) {
  return api.post<{ ok: true; email: string; created: boolean }>("/admin/set-password", {
    email,
    password,
  });
}

/** Remove an admin's authenticator so they set it up again at their next sign-in. */
export function resetSecondStep(email: string) {
  return api.post<{ ok: true; email: string }>(`${SECOND_STEP_PATH}/reset`, { email });
}

/**
 * Provision a login for someone else (e.g. a charity owner): creates a brand-new
 * Firebase account with a password + a Postgres user row. Rejects an email that
 * already exists so it can never overwrite an existing account.
 */
export function createUser(input: { email: string; password: string; name: string; role?: string }) {
  return api.post<{ user: unknown }>("/admin/users", input);
}

/**
 * Upload (or clear) an organization's logo or hero image. Mints a signed URL,
 * PUTs the bytes straight to the bucket, then attaches the stored key to the
 * charity. Pass file=null to remove the current image.
 */
export async function uploadOrgImage(
  orgId: string,
  kind: "logo" | "hero",
  file: File | null,
): Promise<{ logoUrl: string | null; heroUrl: string | null }> {
  if (!file) {
    return api.post(`/admin/organizations/${orgId}/image`, { kind, storageKey: null });
  }
  const up = await api.post<{ uploadUrl: string; storageKey: string; headers: Record<string, string> }>(
    `/admin/organizations/${orgId}/image-upload-url`,
    { contentType: file.type },
  );
  const put = await fetch(up.uploadUrl, { method: "PUT", headers: up.headers, body: file });
  if (!put.ok) throw new ApiError(put.status, "Image upload to storage failed.");
  return api.post(`/admin/organizations/${orgId}/image`, { kind, storageKey: up.storageKey });
}

export type OrgMember = {
  id: string;
  name: string | null;
  handle: string | null;
  email: string | null;
  userRole: string;
  status: string;
  membershipRole: "owner" | "admin" | "supporter";
  linkedAt: string;
};

/** Users linked to an organization (owners first). */
export function listMembers(orgId: string) {
  return api.get<{ members: OrgMember[] }>(`/admin/organizations/${orgId}/members`);
}
/**
 * Link a user to an organization, or change their role.
 * owner = money path (Stripe) — assigned by the system, not picked here;
 * admin = manage content, no money; supporter = connected only (gets a Give button on their posts).
 */
export function addMember(orgId: string, userId: string, role: "owner" | "admin" | "supporter") {
  return api.post<{ member: OrgMember }>(`/admin/organizations/${orgId}/members`, { userId, role });
}
/** Unlink a user from an organization. */
export function removeMember(orgId: string, userId: string) {
  return api.del<{ id: string; removed: boolean }>(`/admin/organizations/${orgId}/members/${userId}`);
}

export type CampaignMember = {
  id: string;
  name: string | null;
  handle: string | null;
  email: string | null;
  userRole: string;
  status: string;
  membershipRole: "admin" | "supporter";
  linkedAt: string;
};

/** Users linked to a specific campaign. */
export function listCampaignMembers(campaignId: string) {
  return api.get<{ members: CampaignMember[] }>(`/admin/campaigns/${campaignId}/members`);
}
/**
 * Link a user to a campaign, or change their role (upsert; re-POST changes role).
 * admin = manage this campaign's content; supporter = connected only (gets a Give
 * button on their posts). Campaigns have no owner role.
 */
export function addCampaignMember(campaignId: string, userId: string, role: "admin" | "supporter") {
  return api.post<{ member: CampaignMember }>(`/admin/campaigns/${campaignId}/members`, { userId, role });
}
/** Unlink a user from a campaign. */
export function removeCampaignMember(campaignId: string, userId: string) {
  return api.del<{ id: string; removed: boolean }>(`/admin/campaigns/${campaignId}/members/${userId}`);
}

/** The campaign shape the backend returns from the primary endpoint (and edit). */
export type AdminCampaign = {
  id: string;
  charityId: string;
  title: string;
  goalCents: number | string;
  raisedCents: number | string;
  currency: string;
  status: string;
  isPrimary: boolean;
  createdAt: string;
};

/**
 * Mark a campaign as its charity's MAIN campaign — the default Give target that
 * receives donations from the Give button on connected people's posts. The backend
 * clears the primary flag on the charity's other campaigns in the same transaction.
 */
export function setCampaignPrimary(id: string) {
  return api.post<AdminCampaign>(`/admin/campaigns/${id}/primary`);
}
