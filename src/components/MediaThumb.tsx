/**
 * Native cover for a feed/grid tile. Shows a still image when there is one; for a
 * VIDEO with no still it generates ONE poster frame with expo-video-thumbnails and
 * caches it.
 *
 * It deliberately does NOT mount a live expo-video player per tile. A grid of
 * several videos (profile Videos tab, Saved, Search) would create one ExoPlayer
 * EACH, and Android has only a handful of hardware video decoders — exhausting
 * them caused intermittent native crashes and sluggishness. getThumbnailAsync
 * grabs a single frame and releases the decoder immediately, so a whole grid stays
 * light. While the frame is being generated (or if it can't be — e.g. some remote
 * HLS streams) the themed placeholder shows and the caller's play glyph still
 * marks it as a video. The web build (MediaThumb.web.tsx) uses a DOM <video> frame.
 */
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import * as VideoThumbnails from "expo-video-thumbnails";
import { useThemeColors } from "@/theme/useTheme";

export function MediaThumb({
  imageUrl,
  videoUrl,
  isVideo,
}: {
  imageUrl?: string;
  videoUrl?: string;
  isVideo?: boolean;
}) {
  const tc = useThemeColors();
  // A subtle theme fill behind every cover so a tile that hasn't painted yet reads
  // as a deliberate surface, never a blank/broken box.
  const placeholder = (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tc.foreground + "14" }]} pointerEvents="none" />
  );

  // Prefer an explicit still: a poster, or — for a NON-video item whose media
  // happens to live in `videoUrl` — that URL rendered as an image.
  const still = imageUrl ?? (!isVideo ? videoUrl : undefined);

  // For a video with no poster, generate a single still frame (cached) instead of
  // mounting a live player.
  const [frame, setFrame] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!still && isVideo && videoUrl) {
      VideoThumbnails.getThumbnailAsync(videoUrl, { time: 100, quality: 0.5 })
        .then((r) => {
          if (!cancelled) setFrame(r.uri);
        })
        .catch(() => {
          // Leave the placeholder in place; the caller draws a play glyph over it.
        });
    }
    return () => {
      cancelled = true;
    };
  }, [still, isVideo, videoUrl]);

  const src = still ?? frame;
  if (src) {
    return (
      <>
        {placeholder}
        <Image source={{ uri: src }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      </>
    );
  }

  return placeholder;
}
