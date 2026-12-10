// Media storage on Firebase Storage (Google Cloud Storage).
//
// We do NOT host or proxy media ourselves and we never put bytes in Postgres.
// The DB holds only a `storage_key`; the file + CDN delivery are the bucket's
// job. The backend mints a short-lived signed URL so the client PUTs the file
// straight to the bucket. Because the Admin SDK is initialised from the full
// service-account key, URLs are signed locally — no extra IAM round-trip.
import { getStorage } from "firebase-admin/storage";
import { randomUUID } from "node:crypto";
import "./firebase.js"; // side-effect: initialise the Admin app
import { env } from "./env.js";

const UPLOAD_URL_TTL_MS = 15 * 60 * 1000;

const EXT_BY_CONTENT_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

export const IMAGE_CONTENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
]);
export const VIDEO_CONTENT_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm"]);

export function bucket() {
  return getStorage().bucket(env.storageBucket);
}

/** A fresh, collision-free object key, namespaced by owner. */
export function newStorageKey(ownerId: string, contentType: string): string {
  const ext = EXT_BY_CONTENT_TYPE[contentType] ?? "bin";
  return `media/${ownerId}/${randomUUID()}.${ext}`;
}

/** Short-lived signed URL the client PUTs the file to (with Content-Type). */
export async function signedUploadUrl(key: string, contentType: string): Promise<string> {
  const [url] = await bucket().file(key).getSignedUrl({
    version: "v4",
    action: "write",
    expires: Date.now() + UPLOAD_URL_TTL_MS,
    contentType,
  });
  return url;
}

/**
 * Public CDN URL for a stored object. The feed, avatars and campaign images are
 * public, so bucket objects are served read-only to anyone (enforced by the
 * Storage security rules). Swap this for a signed read URL if a bucket/prefix
 * is ever made private.
 */
export function mediaUrl(key: string): string {
  return `https://storage.googleapis.com/${env.storageBucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

/** Inverse of mediaUrl: recover the object key from one of our bucket URLs, or
 *  null if the URL isn't ours (e.g. an external/sample avatar). */
export function keyFromUrl(url: string): string | null {
  const prefix = `https://storage.googleapis.com/${env.storageBucket}/`;
  if (!url.startsWith(prefix)) return null;
  return url.slice(prefix.length).split("/").map(decodeURIComponent).join("/");
}
