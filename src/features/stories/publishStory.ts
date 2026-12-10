/**
 * Publish a story to the backend. Only called when a real backend is configured
 * (env.apiConfigured); the composer always saves to the in-memory store too so
 * "Your story" is viewable instantly. Media is uploaded to Storage first, then
 * the story is posted with a single frame (image/video or text).
 */
import { api } from "@/lib/api";
import { uploadMedia, type PickedMedia } from "@/features/create/upload";

type StoryFrameBody = {
  kind: "image" | "video" | "text";
  mediaId?: string;
  bgGradient?: [string, string];
  text?: string;
  textColor?: string;
};

export async function publishStory(opts: {
  media: PickedMedia | null;
  text?: string;
  bg?: [string, string];
  textColor?: string;
}): Promise<void> {
  let frame: StoryFrameBody;
  if (opts.media) {
    const { mediaId } = await uploadMedia(opts.media);
    frame = { kind: opts.media.type, mediaId, text: opts.text, textColor: opts.textColor };
  } else {
    frame = { kind: "text", bgGradient: opts.bg, text: opts.text, textColor: opts.textColor };
  }
  await api.post("/stories", { frames: [frame] });
}
