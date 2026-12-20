/**
 * Stripe Connect onboarding for the charity the signed-in user runs.
 *
 * The server hands back a single-use Stripe account link. Stripe then returns
 * the browser to the web pages /connect/return (done or left early) or
 * /connect/refresh (the link expired or was already used).
 */
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { api, ApiError, endpoints } from "@/lib/api";
import { env } from "@/lib/env";

export type ConnectStatus = {
  onboarded: boolean;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  /** Present once onboarding has been started. */
  accountId?: string;
  /**
   * The viewer's relationship to this organisation, when the backend reports
   * it. `owner` controls the money path (Stripe onboarding, payouts, bank
   * details); `member` manages content only. Absent on older backends — the
   * dashboard then infers a member from a 403 on the owner-only money routes.
   */
  role?: "owner" | "member";
};

export const isConnectReady = (s: ConnectStatus | null) => !!s?.chargesEnabled && !!s.payoutsEnabled;

/**
 * Deep link (scheme from app.config.ts) that the web pages use to send someone
 * from the in-app browser back to the native app.
 */
export const APP_DASHBOARD_LINK = "ksi://organisations/dashboard";
export const APP_DASHBOARD_EXPIRED_LINK = `${APP_DASHBOARD_LINK}?connect=expired`;

/**
 * - `returned`: the in-app browser closed; check the status again.
 * - `expired`: the Stripe link was no longer valid; a new one is needed.
 * - `redirecting`: web only, this tab is on its way to Stripe.
 * - `demo`: no live backend, so there is nothing to open.
 */
export type OnboardingResult = "returned" | "expired" | "redirecting" | "demo";

export async function startOnboarding(): Promise<OnboardingResult> {
  // Without a live API this request would never settle (see staticRequest in api.ts).
  if (!env.apiConfigured) return "demo";

  const res = await api.post<{ url?: string } | null>(endpoints.payments.stripeConnect);
  const url = res?.url;
  if (!url || !/^https?:\/\//.test(url)) return "demo";

  if (Platform.OS === "web") {
    // Same tab: a popup opened after the request above would be blocked.
    window.location.assign(url);
    return "redirecting";
  }

  // Unlike openBrowserAsync, this waits for the browser to close on Android too.
  const result = await WebBrowser.openAuthSessionAsync(url, APP_DASHBOARD_LINK);
  return result.type === "success" && result.url.includes("connect=expired") ? "expired" : "returned";
}

/** Latest onboarding state, or null when there is no live backend or no charity. */
export async function fetchConnectStatus(): Promise<ConnectStatus | null> {
  if (!env.apiConfigured) return null;
  try {
    // The server resolves the charity from the signed-in user.
    return await api.get<ConnectStatus>(endpoints.payments.stripeConnectStatus);
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) return null;
    throw e;
  }
}

export function onboardingErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 400) return "Your account isn't linked to an organisation yet. Apply first, then set up payouts.";
    if (e.status === 401) return "Your session has expired. Sign in again, then set up payouts.";
    if (e.status === 403) return "Your account isn't allowed to set up payouts for this organisation.";
    return "Stripe setup isn't available right now. Please try again in a few minutes.";
  }
  return "Couldn't open Stripe. Check your connection and try again.";
}
