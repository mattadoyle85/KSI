/**
 * Native cover for a feed/grid tile. Shows the image when there is one;
 * for a VIDEO with no still image it renders a muted, paused expo-video frame
 * as the poster (the same player the feed uses) so video tiles in the profile
 * Videos tab, Saved and Search show the real first frame instead of a blank
 * box. A subtle theme-coloured placeholder sits behind the media so a tile that
 * hasn't painted yet reads as an intentional surface, never an empty box; the
 * real frame fades in over it once the player is ready. The web build
 * (MediaThumb.web.tsx) uses a raw DOM <video> for the same.
 */
import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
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
  // A subtle theme fill behind every cover: if the image/frame is slow to load
  // the tile still reads as a deliberate surface rather than a blank box. The
  // low-alpha foreground works in both light and dark mode.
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
    // Only spin up a player when there's actually a video — keeps a grid of
    // many tiles light.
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
 * A still first frame for a grid video tile. The player stays paused and muted
 * so nothing plays or makes sound. VideoView often shows nothing until the
 * player has loaded, so we wait for the `readyToPlay` status, nudge the player
 * to a small time to force frame 0 to paint, and only then fade the frame in
 * over the placeholder. Wrapped with pointerEvents="none" so taps fall through
 * to the tile's surrounding Pressable (open-post navigation).
 */
function VideoThumb({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.muted = true;
    p.pause();
  });
  const opacity = useRef(new Animated.Value(0)).current;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sub = player.addListener("statusChange", ({ status }) => {
      if (status === "readyToPlay") {
        // Seeking to a small, non-zero time forces the decoder to render a
        // frame so VideoView shows the clip's start instead of staying blank.
        try {
          player.currentTime = 0.1;
        } catch {}
        setReady(true);
      }
    });
    return () => sub.remove();
  }, [player]);

  useEffect(() => {
    if (ready) {
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    }
  }, [ready, opacity]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]} pointerEvents="none">
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
      />
    </Animated.View>
  );
}
