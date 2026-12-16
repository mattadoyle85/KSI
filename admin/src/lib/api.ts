// Authed calls from the admin console to the KSI backend. The console is
// otherwise Firestore-backed; this is for actions only the backend can do —
// e.g. setting an admin's Firebase password via the Admin SDK. The signed-in
// admin's Firebase ID token is sent as a Bearer; the backend re-checks the role.
import { auth } from "./firebase";

const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

async function authedPost<T>(path: string, body: unknown): Promise<T> {
  if (!API_URL) {
    throw new Error("The backend isn't configured yet (set VITE_API_URL for the admin build).");
  }
  const current = auth.currentUser;
  if (!current) throw new Error("You're not signed in.");
  const token = await current.getIdToken();
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}

/**
 * Set (or provision) an admin's login password. The backend restricts the
 * target to the configured admin accounts and marks the login email verified.
 * `created` is true when a brand-new login was provisioned.
 */
export function setAdminPassword(email: string, password: string) {
  return authedPost<{ ok: true; email: string; created: boolean }>("/admin/set-password", {
    email,
    password,
  });
}
