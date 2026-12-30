/**
 * A still cover for a feed/grid tile. For a photo it's the image; for a VIDEO
 * it's the clip's first frame (a muted <video> preloaded to metadata and seeked
 * to ~0.1s) so video tiles in the profile Videos tab, Saved and Search show the
 * real poster instead of a blank box. A subtle theme-coloured placeholder sits
 * behind the media so a tile that hasn't painted yet (or a frame that can't
 * decode) reads as an intentional surface, never an empty box. Web
 * implementation (raw DOM <video>); native uses expo-video in MediaThumb.tsx.
 */
import { useState } from "react";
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
  // A subtle theme fill behind every cover so a slow or undecodable frame still
  // reads as a deliberate surface. The low-alpha foreground works in both modes.
  const placeholder = (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tc.foreground + "14" }]} pointerEvents="none" />
  );

  if (imageUrl) {
    return (
      <>
        {placeholder}
        <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      </>
    );
  }
  if (isVideo && videoUrl) {
    return (
      <>
        {placeholder}
        <VideoThumb url={videoUrl} />
      </>
    );
  }
  if (!isVideo && videoUrl) {
    return (
      <>
        {placeholder}
        <Image source={{ uri: videoUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      </>
    );
  }
  return placeholder;
}

/**
 * The clip's first frame as a poster. The #t=0.1 fragment nudges the browser to
 * decode and paint the first frame without playing; muted + metadata preload
 * keeps it cheap. The frame fades in once it has decoded; if it can't decode we
 * leave the placeholder showing (the <video> is hidden) rather than a broken
 * box. pointerEvents is off so taps fall through to the tile's Pressable.
 */
function VideoThumb({ url }: { url: string }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed) return null; // placeholder behind us stays visible

  return (
    <video
      src={`${url}#t=0.1`}
      muted
      playsInline
      preload="metadata"
      onLoadedData={() => setReady(true)}
      onError={() => setFailed(true)}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        pointerEvents: "none",
        opacity: ready ? 1 : 0,
        transition: "opacity 200ms ease",
      }}
    />
  );
}
