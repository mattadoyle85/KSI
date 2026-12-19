/**
 * Live-room reactions (Instagram-style floating hearts).
 *
 * Every tap spawns a heart locally right away (optimistic), and — when a backend
 * is configured — fires an ephemeral "reaction" signal on the room's realtime
 * channel so everyone else watching sees it too. Incoming reactions from other
 * viewers spawn hearts the same way; we skip the echo of our own taps by userId.
 *
 * Reactions are deliberately NOT persisted (they're transient, high-volume
 * sugar) — they ride the existing WebSocket relay, not REST.
 *
 * TODO(realtime): the backend relays "reaction" frames on stream:<id> with no
 * rate limiting or batching. A very active room could get chatty; if that bites,
 * coalesce bursts (e.g. send a count every ~200ms) before the relay hop.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { subscribe, signal } from "@/lib/realtime";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";

export type Heart = { key: number; x: number; hue: number };

// Reds / pinks, Instagram-ish.
const HUES = [0, 340, 20, 350, 330];

const live = env.apiConfigured;

export function useReactions(streamId: string) {
  const { user } = useAuth();
  const myId = user?.id;
  const [hearts, setHearts] = useState<Heart[]>([]);
  const seq = useRef(0);

  const spawn = useCallback(() => {
    seq.current += 1;
    const h: Heart = {
      key: seq.current,
      x: Math.round((Math.random() - 0.5) * 48), // horizontal drift seed
      hue: HUES[Math.floor(Math.random() * HUES.length)],
    };
    // Cap the live set so a flood can't grow unbounded before each heart's
    // animation removes it.
    setHearts((prev) => (prev.length >= 60 ? [...prev.slice(-59), h] : [...prev, h]));
  }, []);

  const remove = useCallback((key: number) => {
    setHearts((prev) => prev.filter((h) => h.key !== key));
  }, []);

  // A tap: optimistic local heart + realtime hop so other viewers see it.
  const react = useCallback(() => {
    spawn();
    if (live) signal(`stream:${streamId}`, "reaction");
  }, [spawn, streamId]);

  // Receive other viewers' reactions over the room channel (skip our own echo).
  useEffect(() => {
    if (!live) return;
    const unsub = subscribe(`stream:${streamId}`, (frame) => {
      if (frame.type === "reaction" && frame.userId !== myId) spawn();
    });
    return unsub;
  }, [streamId, myId, spawn]);

  return { hearts, react, remove };
}
