/**
 * Thin wrapper over expo-video. Plays an HLS (prod/Mux) or MP4 (dev stub) URL,
 * looping and muted by default (feed/clips autoplay), with a poster image shown
 * until the first frame. `active` lets a list pause off-screen players.
 */
import { useEffect } from "react";
import { View } from "react-native";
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

  return (
    <View style={[{ backgroundColor: "#0f1a14" }, style]}>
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
