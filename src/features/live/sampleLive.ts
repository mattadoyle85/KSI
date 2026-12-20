/**
 * Offline sample data for the live room, used when no backend/STOMP server is
 * configured. Safe to delete once realtime is wired up.
 */
import type { Author } from "@/features/feed/types";
import type { ChatMessage, StreamInfo } from "./types";

const people: Author[] = [
  { id: "u2", name: "Hope Chapel", handle: "hopechapel", verified: true },
  { id: "u7", name: "Mary A.", handle: "marya" },
  { id: "u8", name: "Josiah", handle: "josiah_k" },
  { id: "u9", name: "Esther N.", handle: "esthern" },
  { id: "u10", name: "Caleb", handle: "caleb" },
  { id: "u11", name: "Priscilla", handle: "pris" },
];

export function sampleStream(id: string): StreamInfo {
  return {
    id,
    title: "Sunday Morning Worship",
    host: people[0],
    viewers: 842,
    startedAt: new Date(Date.now() - 23 * 60_000).toISOString(),
    // A public HLS test manifest so the no-backend demo plays real video (the
    // live deploy uses the backend's Cloudflare Stream URL instead), and a
    // campaign so the Give button appears and works in the demo room.
    playbackUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    status: "live",
    campaignId: "camp-6",
  };
}

export const sampleMessages: ChatMessage[] = [
  { id: "m1", author: people[2], text: "Good morning from Nairobi! 🙌", createdAt: iso(-180), kind: "message" },
  { id: "m2", author: people[3], text: "So glad to be here today.", createdAt: iso(-150), kind: "message" },
  { id: "m3", author: people[4], text: "Praying for everyone watching ❤️", createdAt: iso(-120), kind: "message" },
  { id: "m4", author: people[1], text: "gave $25", createdAt: iso(-90), kind: "donation", amount: 25, currency: "USD" },
  { id: "m5", author: people[5], text: "Amen 🙏", createdAt: iso(-60), kind: "message" },
  { id: "m6", author: people[2], text: "The worship is beautiful", createdAt: iso(-30), kind: "message" },
];

const chatter = [
  "Amen! 🙏",
  "God bless you all",
  "Watching from London 🇬🇧",
  "This touched my heart ❤️",
  "Hallelujah!",
  "Praying for the wells campaign",
  "Sending love from Lagos",
  "So encouraging 🙌",
];

let n = 100;
export function randomMessage(): ChatMessage {
  const author = people[2 + Math.floor(Math.random() * (people.length - 2))];
  const donate = Math.random() < 0.15;
  n += 1;
  return donate
    ? {
        id: `s${n}`,
        author,
        text: "gave",
        createdAt: new Date().toISOString(),
        kind: "donation",
        amount: [5, 10, 20, 50][Math.floor(Math.random() * 4)],
        currency: "USD",
      }
    : {
        id: `s${n}`,
        author,
        text: chatter[Math.floor(Math.random() * chatter.length)],
        createdAt: new Date().toISOString(),
        kind: "message",
      };
}

function iso(secondsAgo: number) {
  return new Date(Date.now() + secondsAgo * 1000).toISOString();
}
