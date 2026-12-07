/**
 * Your own story — an in-memory store so a story you create is viewable right
 * away (and shows a ring on the "Your story" tile) without a backend. Reactive
 * via useSyncExternalStore so the rail updates the moment you share. Swap for
 * an API later. Stories normally expire after 24h; here they last the session.
 */
import { useSyncExternalStore } from "react";

export type StoryFrame = {
  id: string;
  kind: "image" | "video" | "text";
  /** image / video source */
  uri?: string;
  /** text-story background gradient [top-left, bottom-right] */
  bg?: [string, string];
  text?: string;
  textColor?: string;
  createdAt: string;
};

/** On-brand background gradients for text stories. */
export const STORY_GRADIENTS: [string, string][] = [
  ["#1f6f54", "#0a1410"],
  ["#d9b44a", "#7d5f12"],
  ["#4b6cb7", "#182848"],
  ["#cf4d6f", "#3a0ca3"],
  ["#11998e", "#38ef7d"],
  ["#5b2c6f", "#0b8793"],
];

export const STORY_TEXT_COLORS = ["#ffffff", "#0a1410", "#ffe9a8", "#ffd1dc"];

let MY_STORY: StoryFrame[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function addMyStory(frame: Omit<StoryFrame, "id" | "createdAt">) {
  const f: StoryFrame = { id: `s${Date.now()}`, createdAt: new Date().toISOString(), ...frame };
  MY_STORY = [...MY_STORY, f];
  emit();
}

export function getMyStory(): StoryFrame[] {
  return MY_STORY;
}

export function clearMyStory() {
  MY_STORY = [];
  emit();
}

/** Reactive view of your story for the rail / viewer. */
export function useMyStory() {
  const frames = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => MY_STORY,
    () => MY_STORY,
  );
  return { frames, has: frames.length > 0 };
}

/**
 * Which authors' stories you've viewed this session — so the rail ring greys
 * out (seen) after you open one, Instagram-style. No backend yet.
 */
const SEEN = new Set<string>();
let seenVersion = 0;
const seenListeners = new Set<() => void>();

export function markStorySeen(authorId: string) {
  if (!authorId || SEEN.has(authorId)) return;
  SEEN.add(authorId);
  seenVersion++;
  seenListeners.forEach((l) => l());
}

export function isStorySeen(authorId: string) {
  return SEEN.has(authorId);
}

/** Subscribe the rail to seen-state changes (returns a version counter). */
export function useSeenStories() {
  return useSyncExternalStore(
    (cb) => {
      seenListeners.add(cb);
      return () => seenListeners.delete(cb);
    },
    () => seenVersion,
    () => seenVersion,
  );
}
