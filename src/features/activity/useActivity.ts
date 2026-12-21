/**
 * Activity data: notifications and the signed-in user's giving history. Reads
 * the backend when configured, otherwise falls back to sample content.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { Author } from "@/features/feed/types";
import type { AppNotification, Gift, NotificationType, NotificationGroup } from "./sample";
import { sampleNotifications, sampleGifts } from "./sample";

type ApiNotification = {
  id: string;
  type: string;
  actor: Author;
  text: string;
  time: string;
  unread: boolean;
  group?: string;
  target?: string;
};

const KNOWN: NotificationType[] = ["like", "comment", "follow", "gift", "charity_approved"];
const asType = (t: string): NotificationType => (KNOWN.includes(t as NotificationType) ? (t as NotificationType) : "like");
const GROUPS: NotificationGroup[] = ["today", "week", "earlier"];
const asGroup = (g?: string): NotificationGroup => (GROUPS.includes(g as NotificationGroup) ? (g as NotificationGroup) : "earlier");

/** Bucket a relative time string ("2m", "3h", "1d", "2w") into a section. */
function groupFromTime(time: string): NotificationGroup {
  const m = /^(\d+)\s*(m|min|h|hr|d|w|mo|y)/i.exec(time.trim());
  if (!m) return "earlier";
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === "m" || unit === "min" || unit === "h" || unit === "hr") return "today";
  if (unit === "d") return n < 7 ? "week" : "earlier";
  return "earlier";
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>(env.hasBackend ? [] : sampleNotifications);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) return;
    (async () => {
      try {
        const list = await api.get<ApiNotification[]>("/notifications");
        if (active)
          setNotifications(
            list.map((n) => ({ id: n.id, type: asType(n.type), actor: n.actor, text: n.text, time: n.time, unread: n.unread, group: n.group ? asGroup(n.group) : groupFromTime(n.time), target: n.target }))
          );
      } catch {
        /* keep empty */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((ns) => ns.map((n) => ({ ...n, unread: false })));
    if (env.hasBackend) api.post("/notifications/read-all").catch(() => {});
  }, []);

  return { notifications, markAllRead };
}

type ApiDonation = {
  id: string;
  amount: number;
  currency: string;
  campaignTitle: string | null;
  charityName: string | null;
  status: string;
  createdAt: string;
};

function dayLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function useMyGiving() {
  const [gifts, setGifts] = useState<Gift[] | null>(env.hasBackend ? null : sampleGifts);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend) return;
    (async () => {
      try {
        const list = await api.get<ApiDonation[]>("/users/me/donations");
        if (active)
          setGifts(
            list.map((d) => ({
              id: d.id,
              campaign: d.campaignTitle ?? "A campaign",
              charity: d.charityName ?? "",
              amount: d.amount,
              currency: d.currency,
              date: dayLabel(d.createdAt),
            }))
          );
      } catch {
        if (active) setGifts([]);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return gifts ?? [];
}
