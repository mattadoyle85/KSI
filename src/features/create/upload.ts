/**
 * Media upload helpers for the create flow.
 *
 * Video goes through the provider's direct-upload: ask the backend for an
 * upload target, PUT the bytes straight there (skipped against the dev stub,
 * which assigns a sample clip), then create the post with the uploadId so the
 * server resolves the transcoded asset. Images use the simple multipart upload.
 */
import * as ImagePicker from "expo-image-picker";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { tokenStore } from "@/lib/storage";

export type PickedMedia = { uri: string; type: "image" | "video"; mimeType?: string };

export async function pickMedia(kind: "all" | "images" | "videos" = "all"): Promise<PickedMedia | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes:
      kind === "images" ? ["images"] : kind === "videos" ? ["videos"] : ["images", "videos"],
    quality: 1,
    videoMaxDuration: 90,
  });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  return { uri: a.uri, type: a.type === "video" ? "video" : "image", mimeType: a.mimeType };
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
  return res.assets.map((a) => ({ uri: a.uri, type: "image" as const, mimeType: a.mimeType }));
}

type DirectUpload = { uploadId: string; uploadUrl: string };

/** Start a direct video upload and PUT the bytes to the provider (skipped for the stub). */
export async function uploadVideo(media: PickedMedia): Promise<string> {
  const { uploadId, uploadUrl } = await api.post<DirectUpload>("/media/video-upload");
  // The stub returns a local placeholder URL and ignores the bytes; a real
  // provider (Mux) returns an absolute URL we PUT the file to.
  if (/^https?:\/\//i.test(uploadUrl)) {
    const blob = await (await fetch(media.uri)).blob();
    await fetch(uploadUrl, { method: "PUT", body: blob, headers: { "Content-Type": media.mimeType ?? "video/mp4" } });
  }
  return uploadId;
}

/** Upload an image via the multipart endpoint; returns its served URL. */
export async function uploadImage(media: PickedMedia): Promise<string> {
  const form = new FormData();
  const name = media.uri.split("/").pop() ?? "upload.jpg";
  // @ts-expect-error — RN FormData file shape
  form.append("file", { uri: media.uri, name, type: media.mimeType ?? "image/jpeg" });
  const res = await fetch(`${env.apiUrl}/media`, {
    method: "POST",
    headers: { ...(tokenStore.get() ? { Authorization: `Bearer ${tokenStore.get()}` } : {}) },
    body: form,
  });
  const json = (await res.json()) as { url: string };
  return json.url;
}

type CreatePostBody = {
  caption?: string;
  uploadId?: string;
  mediaUrl?: string;
  /** Carousel: several image URLs in order. */
  mediaUrls?: string[];
  mediaType?: "image" | "video";
  visibility?: string;
};

export function createPost(body: CreatePostBody) {
  return api.post("/posts", body);
}
