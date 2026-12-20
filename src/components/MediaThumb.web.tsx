/**
 * A still cover for a feed/grid tile. For a photo it's the image; for a VIDEO
 * it's the clip's first frame (a muted <video> preloaded to metadata and seeked
 * to ~0.1s) so video tiles in the profile Videos tab, Saved and Search show the
 * real poster instead of a blank box. Web implementation (raw DOM <video>);
 * native falls back to the image/placeholder in MediaThumb.tsx.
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
  if (imageUrl) {
    return <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />;
  }
  if (isVideo && videoUrl) {
    return (
      // The #t=0.1 fragment nudges the browser to decode and paint the first
      // frame as the poster without playing. Muted + metadata keeps it cheap.
      <video
        src={`${videoUrl}#t=0.1`}
        muted
        playsInline
        preload="metadata"
        style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover" }}
      />
    );
  }
  return null;
}
