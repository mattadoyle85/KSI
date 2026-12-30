/**
 * Native cover for a feed/grid tile. Shows a still image when there is one; for a
 * VIDEO with no still it shows a subtle themed placeholder (the caller overlays a
 * play glyph).
 *
 * It deliberately does NOT spin up a live expo-video player per tile. A grid of
 * several videos (profile Videos tab, Saved, Search) would create one ExoPlayer
 * EACH, and Android has only a handful of hardware video decoders — exhausting
 * them caused intermittent native crashes and sluggishness while scrolling and
 * navigating those grids. A still poster (server-provided `imageUrl`) is used
 * when available; otherwise the placeholder keeps the tile stable and cheap. The
 * web build (MediaThumb.web.tsx) uses a raw DOM <video> frame, which has no such
 * decoder limit.
 */
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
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
  // A subtle theme fill behind every cover: if the image is slow to load the tile
  // still reads as a deliberate surface rather than a blank box. The low-alpha
  // foreground works in both light and dark mode.
  const placeholder = (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tc.foreground + "14" }]} pointerEvents="none" />
  );

  // Prefer a still image: an explicit poster, or — for a NON-video item whose
  // media happens to live in `videoUrl` — that URL rendered as an image.
  const still = imageUrl ?? (!isVideo ? videoUrl : undefined);
  if (still) {
    return (
      <>
        {placeholder}
        <Image source={{ uri: still }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      </>
    );
  }

  // A video with no still frame: show the stable placeholder only. The caller
  // (e.g. the profile grid) overlays a play glyph so it still reads as a video.
  return placeholder;
}
