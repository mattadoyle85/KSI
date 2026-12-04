/**
 * Activity data: notifications and the signed-in user's giving history. Reads
 * the backend when configured, otherwise falls back to sample content.
 */
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { Author } from "@/features/feed/types";
import type { AppNotification, Gift, NotificationType } from "./sample";
import { sampleNotifications, sampleGifts } from "./sample";

type ApiNotification = {
  id: string;
  type: string;
  actor: Author;
  text: string;
  time: string;
  unread: boolean;
};

const KNOWN: NotificationType[] = ["like", "comment", "follow", "gift"];
const asType = (t: string): NotificationType => (KNOWN.includes(t as NotificationType) ? (t as NotificationType) : "like");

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
            list.map((n) => ({ id: n.id, type: asType(n.type), actor: n.actor, text: n.text, time: n.time, unread: n.unread }))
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
        const list = await api.get<ApiDonation[]>("/me/donations");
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
