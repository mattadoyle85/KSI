/**
 * Saved collections — a local, in-memory store (same pattern as the stories
 * draft store) so people can create collections and sort saved posts into them
 * right away, with no backend yet. The default "Saved" collection is implicit
 * and mirrors the post's server-side `saved` flag (POST /posts/:id/save); the
 * named collections below are client-side until a backend lands.
 *
 * Reactive via useSyncExternalStore. Swap the mutations for API calls later.
 */
import { useSyncExternalStore } from "react";

export type Collection = {
  id: string;
  name: string;
  createdAt: string;
};

export type CollectionsState = {
  /** User-created collections (the default "Saved" is implicit, not listed here). */
  collections: Collection[];
  /** collectionId -> postIds it contains. */
  membership: Record<string, string[]>;
};

let STATE: CollectionsState = { collections: [], membership: {} };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function createCollection(name: string, firstPostId?: string): Collection {
  const c: Collection = {
    id: `col_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    createdAt: new Date().toISOString(),
  };
  STATE = {
    collections: [...STATE.collections, c],
    membership: { ...STATE.membership, [c.id]: firstPostId ? [firstPostId] : [] },
  };
  emit();
  return c;
}

export function togglePostInCollection(collectionId: string, postId: string) {
  const cur = STATE.membership[collectionId] ?? [];
  const next = cur.includes(postId) ? cur.filter((p) => p !== postId) : [...cur, postId];
  STATE = { ...STATE, membership: { ...STATE.membership, [collectionId]: next } };
  emit();
}

/** Non-reactive reads (pass the state from useCollectionsState). */
export function postInCollection(s: CollectionsState, collectionId: string, postId: string): boolean {
  return (s.membership[collectionId] ?? []).includes(postId);
}
export function postCollectionCount(s: CollectionsState, postId: string): number {
  return s.collections.reduce((n, c) => n + (postInCollection(s, c.id, postId) ? 1 : 0), 0);
}
export function collectionSize(s: CollectionsState, collectionId: string): number {
  return (s.membership[collectionId] ?? []).length;
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Reactive view of all collections + membership. */
export function useCollectionsState(): CollectionsState {
  return useSyncExternalStore(
    subscribe,
    () => STATE,
    () => STATE,
  );
}
