/**
 * Sample data so the feed renders before a backend exists. The real feed comes
 * from the API (see useFeed); this is the offline fallback + a visual reference
 * for the data shape. Safe to delete once your backend is wired up.
 */
import type { FeedItem, Story } from "./types";

const authors = {
  grace: { id: "u1", name: "Grace Mwangi", handle: "gracem", verified: true },
  hope: { id: "u2", name: "Hope Chapel", handle: "hopechapel", verified: true },
  daniel: { id: "u3", name: "Daniel Okafor", handle: "danielo" },
  wells: { id: "u4", name: "Living Wells", handle: "livingwells", verified: true },
  ruth: { id: "u5", name: "Ruth Bennett", handle: "ruthb" },
  mary: { id: "u7", name: "Mary A.", handle: "marya" },
  josiah: { id: "u8", name: "Josiah", handle: "josiah_k" },
  esther: { id: "u9", name: "Esther N.", handle: "esthern" },
};

export const sampleStories: Story[] = [
  { id: "s0", author: { ...authors.hope, isLive: true } },
  { id: "s1", author: authors.grace },
  { id: "s2", author: { ...authors.wells, isLive: true } },
  { id: "s3", author: authors.daniel, seen: true },
  { id: "s4", author: authors.ruth, seen: true },
];

export const sampleFeed: FeedItem[] = [
  {
    kind: "live",
    id: "f1",
    author: { ...authors.hope, isLive: true },
    streamId: "live-204",
    title: "Sunday Morning Worship — live now",
    viewers: 842,
    createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    caption: "Join us as we gather in worship this morning. 🙏",
    prayerCount: 318,
    commentCount: 96,
    shareCount: 41,
  },
  {
    kind: "campaign",
    id: "f2",
    author: authors.wells,
    campaignId: "camp-77",
    title: "Clean water for Turkana",
    goal: 25000,
    raised: 18650,
    currency: "USD",
    createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
    caption: "We're 74% of the way to funding three new wells. Every gift counts.",
    prayerCount: 540,
    commentCount: 73,
    shareCount: 212,
    prayed: true,
    likedBy: [authors.mary, authors.josiah, authors.grace],
  },
  {
    kind: "post",
    id: "f3",
    author: authors.grace,
    // Square image → actions laid out along the bottom (classic IG photo post).
    mediaWidth: 1080,
    mediaHeight: 1080,
    createdAt: new Date(Date.now() - 4 * 3600_000).toISOString(),
    caption:
      "Grateful for this community. Please keep my family in your prayers this week. 💛",
    prayerCount: 127,
    commentCount: 34,
    shareCount: 8,
    likedBy: [authors.ruth, authors.wells, authors.esther],
  },
  {
    kind: "post",
    id: "f4",
    author: authors.daniel,
    // Portrait video → actions stack down the right side, Reels-style.
    mediaType: "video",
    mediaWidth: 1080,
    mediaHeight: 1920,
    createdAt: new Date(Date.now() - 9 * 3600_000).toISOString(),
    caption: "Baptism Sunday. What a day of new beginnings! ✝️",
    prayerCount: 489,
    commentCount: 58,
    shareCount: 19,
    prayed: true,
    likedBy: [authors.hope, authors.mary, authors.josiah, authors.esther],
  },
];
