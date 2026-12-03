import type { Author } from "@/features/feed/types";

export type NotificationType = "like" | "comment" | "follow" | "gift";

export type AppNotification = {
  id: string;
  type: NotificationType;
  actor: Author;
  text: string;
  time: string;
  unread?: boolean;
};

export type Gift = {
  id: string;
  campaign: string;
  charity: string;
  amount: number;
  currency: string;
  date: string;
};

const a = (id: string, name: string, handle: string, verified = false): Author => ({
  id,
  name,
  handle,
  verified,
});

export const sampleNotifications: AppNotification[] = [
  { id: "n1", type: "like", actor: a("u7", "Mary A.", "marya"), text: "liked your post", time: "2m", unread: true },
  { id: "n2", type: "follow", actor: a("u3", "Daniel Okafor", "danielo"), text: "started following you", time: "1h", unread: true },
  { id: "n3", type: "comment", actor: a("u2", "Hope Chapel", "hopechapel", true), text: 'commented: "Amen! 🙏"', time: "3h" },
  { id: "n4", type: "gift", actor: a("u4", "Living Wells", "livingwells", true), text: "thanked you for your gift", time: "1d" },
  { id: "n5", type: "like", actor: a("u9", "Esther N.", "esthern"), text: "and 12 others liked your clip", time: "2d" },
];

// Demo user hasn't given yet → "My giving" shows the empty state.
export const sampleGifts: Gift[] = [];
