/**
 * "Learn more about Kingdom Seed" — a rounded video card on the welcome screen.
 * Plays a muted, looping preview inline; tap to open fullscreen with sound.
 *
 * Web uses a native <video> (reliable muted autoplay + Fullscreen API); native
 * platforms use expo-video (useVideoPlayer / VideoView).
 */
import { createElement, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { FontAwesome } from "@expo/vector-icons";
import { useVideoPlayer, VideoView } from "expo-video";
import { colors } from "@/theme/colors";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const source = require("../../assets/why-ksi.mp4");

/** Metro web turns a required asset into a URL string or an object with `uri`. */
function resolveUri(src: unknown): string | undefined {
  if (typeof src === "string") return src;
  if (src && typeof src === "object") {
    const o = src as { uri?: string; default?: string };
    return o.uri ?? o.default;
  }
  return undefined;
}

function Caption() {
  return (
    <View style={styles.overlay} pointerEvents="none">
      <View style={styles.playBadge}>
        <FontAwesome name="play" size={11} color={colors.warm.ink} style={{ marginLeft: 2 }} />
      </View>
      <Text style={styles.label} numberOfLines={1}>
        Learn more about Kingdom Seed
      </Text>
    </View>
  );
}

/** Web: autoplaying muted <video>, tap → Fullscreen API with sound. */
function WebIntro() {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const uri = resolveUri(source);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = true;
    el.play().catch(() => {});
    const onFs = () => {
      const active = document.fullscreenElement === el;
      setFullscreen(active);
      el.controls = active;
      if (!active) {
        el.muted = true;
        el.play().catch(() => {});
      }
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const openFullscreen = () => {
    const el = ref.current;
    if (!el) return;
    el.muted = false;
    const req =
      el.requestFullscreen?.() ??
      (el as unknown as { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
    Promise.resolve(req).catch(() => {});
  };

  return (
    <Pressable
      onPress={openFullscreen}
      accessibilityRole="button"
      accessibilityLabel="Learn more about Kingdom Seed"
      style={styles.card}
    >
      {createElement("video", {
        ref,
        src: uri,
        muted: true,
        loop: true,
        autoPlay: true,
        playsInline: true,
        preload: "auto",
        style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" },
      })}
      {!fullscreen ? <Caption /> : null}
    </Pressable>
  );
}

/** Native: expo-video muted autoplay preview, tap → fullscreen with sound. */
function NativeIntro() {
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
      {!fullscreen ? <Caption /> : null}
    </Pressable>
  );
}

export function IntroVideoCard() {
  return Platform.OS === "web" ? <WebIntro /> : <NativeIntro />;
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
