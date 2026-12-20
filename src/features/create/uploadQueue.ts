/**
 * Background upload queue — Instagram-style "post in the background".
 *
 * The create screens don't block on the upload any more: they hand a job to
 * this module-level queue and return to the feed immediately. The queue runs
 * the upload + finalize + create-post off-screen and drives a small progress
 * pill (see UploadIndicator) via useSyncExternalStore, so the indicator keeps
 * running across navigation (it lives outside React state, in this module).
 *
 * On success it fires `onPostPublished` so the feed/clips can refresh and show
 * the new post; on failure the job stays in the queue with a retry.
 */
import { useSyncExternalStore } from "react";
import { uploadMedia, createPost, type PickedMedia } from "./upload";

export type UploadKind = "post" | "reel";
export type UploadStatus = "uploading" | "posting" | "done" | "error";

/** What the create screen wants published, captured so a retry can re-run it. */
export type UploadInput = {
  kind: UploadKind;
  /** Ordered media (empty for a text-only post). */
  media: PickedMedia[];
  mediaType?: "image" | "video";
  caption?: string;
  visibility?: string;
  /** Topic slugs the Home "Topics" feed filters on. */
  tags?: string[];
  /** Real user ids of people tagged in the post (backend validates + notifies). */
  taggedUserIds?: string[];
};

export type UploadJob = {
  id: string;
  kind: UploadKind;
  status: UploadStatus;
  /** 0..1 while bytes upload; 1 once finalizing / creating the post. */
  progress: number;
  /** First media uri, for the pill thumbnail. */
  previewUri?: string;
  isVideo: boolean;
  error?: string;
};

type Entry = UploadJob & { input: UploadInput };

let JOBS: Entry[] = [];
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

const publishListeners = new Set<(kind: UploadKind) => void>();
/** Subscribe to "a post was just published" so a feed can refresh. */
export function onPostPublished(cb: (kind: UploadKind) => void): () => void {
  publishListeners.add(cb);
  return () => publishListeners.delete(cb);
}

function patch(id: string, next: Partial<Entry>) {
  JOBS = JOBS.map((j) => (j.id === id ? { ...j, ...next } : j));
  notify();
}

function remove(id: string) {
  JOBS = JOBS.filter((j) => j.id !== id);
  notify();
}

function messageFor(kind: UploadKind): string {
  return kind === "reel"
    ? "Couldn't share your reel. Tap retry."
    : "Couldn't share your post. Tap retry.";
}

async function run(entry: Entry) {
  const { id, input } = entry;
  try {
    patch(id, { status: "uploading", progress: input.media.length ? 0 : 1, error: undefined });

    const mediaIds: string[] = [];
    for (let i = 0; i < input.media.length; i++) {
      const u = await uploadMedia(input.media[i], (frac) =>
        patch(id, { progress: (i + frac) / input.media.length }),
      );
      mediaIds.push(u.mediaId);
    }

    patch(id, { status: "posting", progress: 1 });
    await createPost({
      caption: input.caption,
      mediaIds: mediaIds.length ? mediaIds : undefined,
      mediaType: input.mediaType,
      visibility: input.visibility,
      tags: input.tags?.length ? input.tags : undefined,
      taggedUserIds: input.taggedUserIds?.length ? input.taggedUserIds : undefined,
    });

    patch(id, { status: "done", progress: 1 });
    publishListeners.forEach((l) => l(input.kind));
    // Let the "Posted" confirmation linger briefly, then clear it.
    setTimeout(() => remove(id), 3500);
  } catch {
    patch(id, { status: "error", error: messageFor(input.kind) });
  }
}

/** Enqueue a post/reel and start uploading in the background. Returns the job id. */
export function startUpload(input: UploadInput): string {
  const first = input.media[0];
  const entry: Entry = {
    id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind: input.kind,
    status: "uploading",
    progress: 0,
    previewUri: first?.uri,
    isVideo: input.mediaType === "video" || first?.type === "video",
    input,
  };
  JOBS = [...JOBS, entry];
  notify();
  void run(entry);
  return entry.id;
}

export function retryUpload(id: string) {
  const entry = JOBS.find((j) => j.id === id);
  if (entry && entry.status === "error") void run(entry);
}

export function dismissUpload(id: string) {
  remove(id);
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Reactive view of the in-flight / recently-finished jobs. */
export function useUploadJobs(): UploadJob[] {
  return useSyncExternalStore(
    subscribe,
    () => JOBS,
    () => JOBS,
  );
}
