/**
 * Media upload for the create flow.
 *
 * Images and video both upload straight to Firebase Storage: ask the backend
 * for a short-lived signed URL (`POST /media/upload-url`), PUT the bytes to it,
 * then finalize (`POST /media/:id/finalize`). The backend only ever records the
 * object key — media bytes never pass through our server.
 */
import * as ImagePicker from "expo-image-picker";
import { api } from "@/lib/api";

export type PickedMedia = {
  uri: string;
  type: "image" | "video";
  mimeType?: string;
  /** Pixel dimensions / video length, when the picker provides them. */
  width?: number;
  height?: number;
  durationMs?: number;
};

/** Normalize an ImagePicker asset, keeping the dimensions the picker reports. */
function toPicked(a: ImagePicker.ImagePickerAsset): PickedMedia {
  return {
    uri: a.uri,
    type: a.type === "video" ? "video" : "image",
    mimeType: a.mimeType,
    // width/height can be 0 when the system didn't provide them — drop those.
    width: a.width || undefined,
    height: a.height || undefined,
    durationMs: a.duration ?? undefined,
  };
}

export async function pickMedia(kind: "all" | "images" | "videos" = "all"): Promise<PickedMedia | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes:
      kind === "images" ? ["images"] : kind === "videos" ? ["videos"] : ["images", "videos"],
    quality: 1,
    videoMaxDuration: 90,
  });
  if (res.canceled || !res.assets?.length) return null;
  return toPicked(res.assets[0]);
}

/**
 * Capture from the camera. On web this opens a file input with `capture` (the
 * device camera on mobile browsers; falls back to the file dialog on desktop);
 * on native it launches the camera UI.
 */
export async function pickFromCamera(kind: "images" | "videos" = "images"): Promise<PickedMedia | null> {
  const res = await ImagePicker.launchCameraAsync({
    mediaTypes: kind === "videos" ? ["videos"] : ["images"],
    quality: 1,
    videoMaxDuration: 90,
  });
  if (res.canceled || !res.assets?.length) return null;
  return toPicked(res.assets[0]);
}

/** Pick up to `limit` images for a carousel post (images only; videos stay single). */
export async function pickImages(limit = 10): Promise<PickedMedia[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
  });
  if (res.canceled || !res.assets?.length) return [];
  return res.assets.map(toPicked);
}

/**
 * Pick photos and/or a video in one go (for the post composer's unified
 * gallery). The caller decides how to reconcile a mixed selection — a post is
 * either a photo carousel OR a single video, so a chosen video collapses the
 * selection to just that video (see MediaGrid).
 */
export async function pickMediaMulti(
  kind: "all" | "images" | "videos" = "all",
  limit = 10,
): Promise<PickedMedia[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes:
      kind === "images" ? ["images"] : kind === "videos" ? ["videos"] : ["images", "videos"],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
    videoMaxDuration: 90,
  });
  if (res.canceled || !res.assets?.length) return [];
  return res.assets.map(toPicked);
}

type UploadTarget = {
  mediaId: string;
  type: "image" | "video";
  storageKey: string;
  uploadUrl: string;
  method: string;
  headers: Record<string, string>;
  url: string;
};

function contentTypeFor(media: PickedMedia): string {
  if (media.mimeType) return media.mimeType;
  return media.type === "video" ? "video/mp4" : "image/jpeg";
}

/**
 * PUT the bytes to a signed Storage URL. When `onProgress` is given we use
 * XMLHttpRequest (which reports upload progress on web and native) so the
 * background-upload pill can show a real progress bar; otherwise a plain fetch.
 */
function putBytes(
  url: string,
  body: Blob,
  headers: Record<string, string>,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  if (!onProgress || typeof XMLHttpRequest === "undefined") {
    return fetch(url, { method: "PUT", body, headers }).then((put) => {
      if (!put.ok) throw new Error(`storage upload failed (${put.status})`);
    });
  }
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.total ? e.loaded / e.total : 0);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`storage upload failed (${xhr.status})`));
    xhr.onerror = () => reject(new Error("storage upload failed"));
    xhr.send(body);
  });
}

/**
 * Upload one picked asset to Firebase Storage via a signed URL and return its
 * media id + servable CDN url. Images and video share this path. Pass
 * `onProgress` (0..1) to drive a progress indicator.
 */
export async function uploadMedia(
  media: PickedMedia,
  onProgress?: (fraction: number) => void,
): Promise<{ mediaId: string; url: string }> {
  const contentType = contentTypeFor(media);
  const dims = { width: media.width, height: media.height, durationMs: media.durationMs };

  // 1. Reserve a media row + get a short-lived signed PUT URL. Pass the known
  //    dimensions so the record carries them from the start.
  const target = await api.post<UploadTarget>("/media/upload-url", { contentType, ...dims });

  // 2. PUT the bytes straight to the bucket (not through our API — the signed
  //    URL carries its own auth, and the Content-Type must match what we signed).
  const blob = await (await fetch(media.uri)).blob();
  await putBytes(target.uploadUrl, blob, target.headers ?? { "Content-Type": contentType }, onProgress);

  // 3. Mark it ready; the backend returns the servable URL. Re-send the
  //    dimensions so finalize can backfill anything missed at reserve time.
  await api.post(`/media/${target.mediaId}/finalize`, dims);
  return { mediaId: target.mediaId, url: target.url };
}

/** Upload an image; returns its served URL (used by the avatar picker). */
export async function uploadImage(media: PickedMedia): Promise<string> {
  return (await uploadMedia(media)).url;
}

type CreatePostBody = {
  caption?: string;
  /** Ordered media ids from uploadMedia (single item or an image carousel). */
  mediaIds?: string[];
  mediaType?: "image" | "video";
  visibility?: string;
  /** Topic slugs the Home "Topics" feed filters on. */
  tags?: string[];
  /** Real user ids of people tagged in the post. */
  taggedUserIds?: string[];
};

export function createPost(body: CreatePostBody) {
  const { taggedUserIds, ...rest } = body;
  return api.post("/posts", {
    ...rest,
    // Only send tagged people when there are any, so posts with none stay clean.
    ...(taggedUserIds?.length ? { taggedUserIds } : {}),
  });
}
