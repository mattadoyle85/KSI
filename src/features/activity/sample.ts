import type { Author } from "@/features/feed/types";

export type NotificationType = "like" | "comment" | "follow" | "gift" | "charity_approved";
export type NotificationGroup = "today" | "week" | "earlier";

export type AppNotification = {
  id: string;
  type: NotificationType;
  actor: Author;
  text: string;
  time: string;
  unread?: boolean;
  /** Which time section the row sits under. */
  group: NotificationGroup;
  /**
   * Optional deep-link target, e.g. "org:<charityId>" (→ org dashboard) or
   * "post:<id>". Set on system notifications like charity_approved.
   */
  target?: string;
};

export type Gift = {
  id: string;
  campaign: string;
  charity: string;
  amount: number;
  currency: string;
  date: string;
};

export const GROUP_LABELS: Record<NotificationGroup, string> = {
  today: "Today",
  week: "This Week",
  earlier: "Earlier",
};

const a = (id: string, name: string, handle: string, verified = false): Author => ({
  id,
  name,
  handle,
  verified,
});

export const sampleNotifications: AppNotification[] = [
  { id: "n1", type: "like", actor: a("u7", "Mary A.", "marya"), text: "liked your post", time: "2m", unread: true, group: "today" },
  { id: "n2", type: "follow", actor: a("u3", "Daniel Okafor", "danielo"), text: "started following you", time: "1h", unread: true, group: "today" },
  { id: "n6", type: "comment", actor: a("u7b", "Grace Okafor", "grace"), text: 'replied: "So moving 🙌"', time: "3h", unread: true, group: "today" },
  { id: "n3", type: "comment", actor: a("u2", "Hope Chapel", "hopechapel", true), text: 'commented: "Amen! 🙏"', time: "5h", group: "today" },
  { id: "n7", type: "gift", actor: a("u8", "Samuel Adeyemi", "samuel"), text: "gave to a campaign you shared", time: "8h", group: "today" },
  { id: "n4", type: "gift", actor: a("u4", "Living Wells", "livingwells", true), text: "thanked you for your gift", time: "1d", group: "week" },
  { id: "n5", type: "like", actor: a("u9", "Esther N.", "esthern"), text: "and 12 others liked your clip", time: "2d", group: "week" },
  { id: "n8", type: "follow", actor: a("u13", "River Church", "riverchurch", true), text: "started following you", time: "3d", group: "week" },
  { id: "n9", type: "like", actor: a("u9b", "Joy Waters", "joy"), text: "liked your comment", time: "4d", group: "week" },
  { id: "n10", type: "comment", actor: a("u11", "Ruth A.", "ruth_a"), text: 'mentioned you: "praying with you 🙏"', time: "1w", group: "earlier" },
  { id: "n11", type: "gift", actor: a("u2b", "Hope Mission", "hopemission", true), text: "reached its goal — thank you!", time: "2w", group: "earlier" },
];

// Demo user hasn't given yet → "My giving" shows the empty state.
export const sampleGifts: Gift[] = [];
