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
 * Upload one picked asset to Firebase Storage via a signed URL and return its
 * media id + servable CDN url. Images and video share this path.
 */
export async function uploadMedia(media: PickedMedia): Promise<{ mediaId: string; url: string }> {
  const contentType = contentTypeFor(media);
  const dims = { width: media.width, height: media.height, durationMs: media.durationMs };

  // 1. Reserve a media row + get a short-lived signed PUT URL. Pass the known
  //    dimensions so the record carries them from the start.
  const target = await api.post<UploadTarget>("/media/upload-url", { contentType, ...dims });

  // 2. PUT the bytes straight to the bucket (not through our API — the signed
  //    URL carries its own auth, and the Content-Type must match what we signed).
  const blob = await (await fetch(media.uri)).blob();
  const put = await fetch(target.uploadUrl, {
    method: "PUT",
    body: blob,
    headers: target.headers ?? { "Content-Type": contentType },
  });
  if (!put.ok) throw new Error(`storage upload failed (${put.status})`);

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
};

export function createPost(body: CreatePostBody) {
  return api.post("/posts", body);
}
