/**
 * Thin wrapper over expo-video. Plays an HLS (prod/Mux) or MP4 (dev stub) URL,
 * looping and muted by default (feed/clips autoplay), with a poster image shown
 * until the first frame. `active` lets a list pause off-screen players.
 */
import { useEffect, useRef, useState } from "react";
import { View, Platform, Pressable, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { AppIcon } from "./AppIcon";
import { GlassOverlayFill, glassOverlayRim } from "./GlassOverlayButton";

type Props = {
  url: string;
  poster?: string;
  muted?: boolean;
  /** when false, the player pauses (e.g. the clip is scrolled off-screen) */
  active?: boolean;
  contentFit?: "cover" | "contain";
  style?: object;
  /**
   * Opt-in: tapping the video toggles play/pause and flashes a centre
   * play/pause indicator. Defaults to false so existing usages (e.g. the
   * comments screen) are unaffected.
   */
  tapTogglesPlayback?: boolean;
  /**
   * Called on each tap when `tapTogglesPlayback` is set, AFTER the play/pause
   * toggle. On native the inner tap Pressable would otherwise swallow the touch
   * before it reached a parent Pressable (e.g. PostCard's double-tap-to-like),
   * so the parent passes its tap handler here to keep that working. On web the
   * click bubbles to the parent on its own, so the web build ignores this.
   */
  onTap?: () => void;
};

export function VideoPlayer({ url, poster, muted = true, active = true, contentFit = "cover", style, tapTogglesPlayback = false, onTap }: Props) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = muted;
    if (active) p.play();
  });

  // Brief centre glyph shown after a manual play/pause tap (opt-in only).
  const [tapGlyph, setTapGlyph] = useState<"play" | "pause" | null>(null);
  const glyphTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashGlyph = (g: "play" | "pause") => {
    setTapGlyph(g);
    if (glyphTimer.current) clearTimeout(glyphTimer.current);
    glyphTimer.current = setTimeout(() => setTapGlyph(null), 650);
  };
  const onTapToggle = () => {
    if (player.playing) {
      player.pause();
      flashGlyph("pause");
    } else {
      player.play();
      flashGlyph("play");
    }
  };
  useEffect(() => () => { if (glyphTimer.current) clearTimeout(glyphTimer.current); }, []);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);

  // On the web (mobile Safari especially), a <video> without playsinline forces
  // fullscreen on play and blocks inline muted autoplay. expo-video doesn't set
  // it, so add it to the rendered element ourselves. No-op on native.
  const containerRef = useRef<View>(null);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const node = containerRef.current as unknown as HTMLElement | null;
    if (!node?.querySelector) return;
    let tries = 0;
    const apply = () => {
      const video = node.querySelector("video") as HTMLVideoElement | null;
      if (video) {
        video.playsInline = true;
        video.setAttribute("playsinline", "");
        video.setAttribute("webkit-playsinline", "");
        video.muted = muted;
      } else if (tries++ < 30) {
        requestAnimationFrame(apply);
      }
    };
    apply();
  }, [url, muted]);

  return (
    <View ref={containerRef} style={[{ backgroundColor: "#000" }, style]}>
      {poster ? (
        <Image
          source={{ uri: poster }}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          contentFit={contentFit}
        />
      ) : null}
      <VideoView
        player={player}
        style={{ width: "100%", height: "100%" }}
        contentFit={contentFit}
        nativeControls={false}
        allowsFullscreen={false}
      />
      {tapTogglesPlayback ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => { onTapToggle(); onTap?.(); }}
          accessibilityRole="button"
          accessibilityLabel="Play or pause video"
        >
          {tapGlyph ? (
            <View style={styles.tapGlyphWrap} pointerEvents="none">
              <View style={styles.tapGlyphCircle}>
                <GlassOverlayFill radius={32} />
                <AppIcon name={tapGlyph} size={28} color="#fff" filled />
              </View>
            </View>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tapGlyphWrap: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  tapGlyphCircle: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", overflow: "hidden", ...glassOverlayRim },
});
