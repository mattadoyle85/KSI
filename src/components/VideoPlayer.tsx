/**
 * Thin wrapper over expo-video. Plays an HLS (prod/Mux) or MP4 (dev stub) URL,
 * looping and muted by default (feed/clips autoplay), with a poster image shown
 * until the first frame. `active` lets a list pause off-screen players.
 */
import { useEffect, useRef } from "react";
import { View, Platform } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";

type Props = {
  url: string;
  poster?: string;
  muted?: boolean;
  /** when false, the player pauses (e.g. the clip is scrolled off-screen) */
  active?: boolean;
  contentFit?: "cover" | "contain";
  style?: object;
};

export function VideoPlayer({ url, poster, muted = true, active = true, contentFit = "cover", style }: Props) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = muted;
    if (active) p.play();
  });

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
    <View ref={containerRef} style={[{ backgroundColor: "#0f1a14" }, style]}>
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
    </View>
  );
}
