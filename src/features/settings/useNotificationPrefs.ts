/**
 * Notification preferences (Settings → Notifications). A small bag of boolean
 * toggles persisted on the user (`notifPrefs` jsonb) via PATCH /users/me. Absent
 * keys default to on, so a brand-new user has everything enabled. Toggling is
 * optimistic (the switch flips immediately) and then persisted; a failed save
 * keeps the optimistic value rather than snapping back.
 */
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";

export type NotifKey = "went_live" | "gifts" | "new_followers" | "ksi_news";

export const NOTIF_SETTINGS: { key: NotifKey; label: string; hint: string }[] = [
  { key: "went_live", label: "Went-live alerts", hint: "When people and ministries you follow start a broadcast" },
  { key: "gifts", label: "Gifts on your broadcasts", hint: "When someone gives during your live stream" },
  { key: "new_followers", label: "New followers", hint: "When someone follows you" },
  { key: "ksi_news", label: "KSI news", hint: "Occasional product updates and highlights from KSI" },
];

export function useNotificationPrefs() {
  const { user, patchUser } = useAuth();
  const prefs = user?.notifPrefs ?? {};

  // Default-on: a key is only "off" when explicitly set to false.
  const value = (k: NotifKey): boolean => prefs[k] !== false;

  const toggle = async (k: NotifKey) => {
    const next = { ...prefs, [k]: !value(k) };
    patchUser({ notifPrefs: next }); // optimistic
    if (!env.apiConfigured) return;
    try {
      await api.patch("/users/me", { notifPrefs: next });
    } catch {
      // Keep the optimistic value; the next successful save reconciles it.
    }
  };

  return { value, toggle, settings: NOTIF_SETTINGS };
}
