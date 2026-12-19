/**
 * The little "Saved · Add to collection" toast that appears when you tap a post's
 * bookmark (Instagram one-tap save). A module-level store drives a single global
 * toast mounted in the tabs layout, so any post's bookmark can raise it and it
 * survives the card scrolling off-screen. Auto-dismisses after a few seconds.
 */
import { useSyncExternalStore } from "react";

export type SaveToastState = {
  /** Monotonic id — bump re-triggers the toast's enter animation. */
  id: number;
  /** true = just saved (offers "Add to collection"); false = just unsaved. */
  saved: boolean;
  /** Opens the post's Add-to-collection sheet; only meaningful when saved. */
  onAddToCollection?: () => void;
};

const DURATION = 3400;

let STATE: SaveToastState | null = null;
let seq = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function showSaveToast(input: { saved: boolean; onAddToCollection?: () => void }) {
  seq += 1;
  STATE = { id: seq, saved: input.saved, onAddToCollection: input.onAddToCollection };
  emit();
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    STATE = null;
    emit();
  }, DURATION);
}

export function dismissSaveToast() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  STATE = null;
  emit();
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useSaveToast(): SaveToastState | null {
  return useSyncExternalStore(
    subscribe,
    () => STATE,
    () => STATE,
  );
}
