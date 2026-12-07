import type { Author } from "@/features/feed/types";

export type DMMessage = { id: string; from: "me" | "them"; text: string; time: string };

export type Conversation = {
  id: string;
  user: Author;
  messages: DMMessage[];
  /** Unread by me (shows a dot + bold in the inbox). */
  unread?: boolean;
  /** "Active now" dot in the inbox + thread. */
  online?: boolean;
};

const u = (id: string, name: string, handle: string, verified = false): Author => ({ id, name, handle, verified });

/**
 * Seed direct messages. A mutable module store so sending in a thread is
 * reflected when you return to the inbox (no backend yet).
 */
export const CONVERSATIONS: Conversation[] = [
  {
    id: "d1",
    user: u("u4", "Living Wells", "livingwells", true),
    online: true,
    messages: [
      { id: "m1", from: "them", text: "Thank you for partnering with us 🙏", time: "2h" },
      { id: "m2", from: "me", text: "Of course — the Turkana work is amazing", time: "2h" },
      { id: "m3", from: "them", text: "We just hit 75%! Boreholes start next week.", time: "1h" },
    ],
  },
  {
    id: "d2",
    user: u("u7", "Grace Okafor", "grace"),
    unread: true,
    messages: [
      { id: "m1", from: "them", text: "Did you see the baptism clip? 😭", time: "40m" },
      { id: "m2", from: "them", text: "Sharing it with my small group", time: "38m" },
    ],
  },
  {
    id: "d3",
    user: u("u2", "Hope Chapel", "hopechapel", true),
    messages: [
      { id: "m1", from: "me", text: "Loved the message on Sunday", time: "1d" },
      { id: "m2", from: "them", text: "Grateful you were there 🙌", time: "1d" },
    ],
  },
  {
    id: "d4",
    user: u("u8", "Samuel Adeyemi", "samuel"),
    online: true,
    messages: [{ id: "m1", from: "them", text: "Praying for you this week", time: "3d" }],
  },
  {
    id: "d5",
    user: u("u9", "Joy Waters", "joy"),
    messages: [{ id: "m1", from: "me", text: "Amen! See you Sunday 🕊️", time: "5d" }],
  },
];
