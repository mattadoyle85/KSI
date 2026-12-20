/**
 * Native cover for a feed/grid tile. Shows the image when there is one;
 * otherwise nothing (the caller's placeholder background + play badge show
 * through). The web build (MediaThumb.web.tsx) additionally renders a video's
 * first frame as the poster.
 */
import { StyleSheet } from "react-native";
import { Image } from "expo-image";

export function MediaThumb({
  imageUrl,
  videoUrl,
  isVideo,
}: {
  imageUrl?: string;
  videoUrl?: string;
  isVideo?: boolean;
}) {
  const uri = imageUrl ?? (isVideo ? undefined : videoUrl);
  if (!uri) return null;
  return <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />;
}
