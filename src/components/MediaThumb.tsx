/**
 * Native cover for a feed/grid tile. Shows the image when there is one;
 * for a VIDEO with no still image it renders a muted, paused expo-video frame
 * as the poster (the same player the feed uses) so video tiles in the profile
 * Videos tab, Saved and Search show the real first frame instead of a blank
 * box. The web build (MediaThumb.web.tsx) uses a raw DOM <video> for the same.
 */
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";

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
    return <VideoThumb url={videoUrl} />;
  }
  if (!isVideo && videoUrl) {
    return <Image source={{ uri: videoUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />;
  }
  return null;
}

/**
 * A still first frame for a grid video tile. The player stays paused and muted
 * so nothing plays or makes sound; VideoView paints the clip's first frame.
 * Wrapped with pointerEvents="none" so taps fall through to the tile's
 * surrounding Pressable (open-post navigation).
 */
function VideoThumb({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.muted = true;
  });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
      />
    </View>
  );
}
