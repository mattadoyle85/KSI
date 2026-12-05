import type { Author } from "@/features/feed/types";

export type ChatMessage = {
  id: string;
  author: Author;
  text: string;
  createdAt: string;
  /** "message" = normal chat, "donation" = highlighted gift, "system" = join/notice */
  kind: "message" | "donation" | "system";
  /** present when kind === "donation" */
  amount?: number;
  currency?: string;
};

export type StreamInfo = {
  id: string;
  title: string;
  host: Author;
  viewers: number;
  /** HLS/WebRTC playback URL — empty in the offline scaffold */
  playbackUrl?: string;
  startedAt: string;
  /** campaign this stream is raising for (enables the live "Give" button) */
  campaignId?: string | null;
  status?: string;
};
