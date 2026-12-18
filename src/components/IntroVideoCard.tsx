/**
 * "Learn more about Kingdom Seed" — a rounded video card on the welcome screen.
 * Plays a muted, looping preview inline; tap to open fullscreen with sound.
 * Cross-platform via expo-video (renders an HTML <video> on web).
 */
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { FontAwesome } from "@expo/vector-icons";
import { useVideoPlayer, VideoView } from "expo-video";
import { colors } from "@/theme/colors";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const source = require("../../assets/why-ksi.mp4");

export function IntroVideoCard() {
  const ref = useRef<VideoView>(null);
  const [fullscreen, setFullscreen] = useState(false);

  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  const openFullscreen = () => {
    try {
      player.muted = false;
    } catch {}
    ref.current?.enterFullscreen();
  };

  return (
    <Pressable
      onPress={openFullscreen}
      accessibilityRole="button"
      accessibilityLabel="Learn more about Kingdom Seed"
      style={styles.card}
    >
      <VideoView
        ref={ref}
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={fullscreen}
        allowsFullscreen
        onFullscreenEnter={() => setFullscreen(true)}
        onFullscreenExit={() => {
          setFullscreen(false);
          try {
            player.muted = true;
          } catch {}
        }}
      />
      {/* Caption bar — hidden while fullscreen. */}
      {!fullscreen ? (
        <View style={styles.overlay} pointerEvents="none">
          <View style={styles.playBadge}>
            <FontAwesome name="play" size={11} color={colors.warm.ink} style={{ marginLeft: 2 }} />
          </View>
          <Text style={styles.label} numberOfLines={1}>
            Learn more about Kingdom Seed
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#000",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "rgba(0,0,0,0.30)",
  },
  playBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.warm.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { color: colors.warm.cream, fontWeight: "700", fontSize: 14 },
});
