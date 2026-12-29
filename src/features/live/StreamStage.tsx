import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { LiveVideo } from "./LiveVideo";
import { useFollow } from "@/features/social/useFollow";
import { compact, relativeTime } from "@/lib/format";
import { colors } from "@/theme/colors";
import type { StreamInfo } from "./types";

/**
 * Full-bleed live video surface (plays the HLS/MP4 playbackUrl), or a themed
 * placeholder when there's no stream URL. Rendered as the backmost layer of the
 * live room so the overlays sit on top of it.
 */
export function StreamVideo({ stream }: { stream: StreamInfo }) {
  if (stream.playbackUrl && stream.status !== "starting") {
    return <LiveVideo url={stream.playbackUrl} muted={false} contentFit="cover" style={{ flex: 1 }} />;
  }
  const starting = stream.status === "starting";
  return (
    <View className="flex-1 items-center justify-center bg-brand-deep px-8">
      <AppIcon name="live" size={64} color="#4A4753" />
      <Text className="text-white/70 mt-3 font-medium text-center">
        {starting ? "Starting soon…" : "Waiting for the host's video…"}
      </Text>
    </View>
  );
}

/** The top overlay row (LIVE badge, viewers, close) shown over the video. */
export function StreamStage({ stream, viewers }: { stream: StreamInfo; viewers: number }) {
  const starting = stream.status === "starting";
  return (
    <>
      {/* Top row: LIVE + viewers + close */}
      <View className="flex-row items-center justify-between px-3">
        <View className="flex-row items-center gap-2">
          <View
            className="flex-row items-center px-2 py-1 rounded-full gap-1.5"
            style={{ backgroundColor: starting ? "rgba(0,0,0,0.55)" : colors.danger }}
          >
            <View className="w-1.5 h-1.5 rounded-full bg-white" />
            <Text className="text-white text-[11px] font-bold tracking-wide">{starting ? "STARTING" : "LIVE"}</Text>
          </View>
          <View className="flex-row items-center bg-black/55 px-2 py-1 rounded-full gap-1">
            <AppIcon name="eye" size={13} color="#fff" filled />
            <Text className="text-white text-[11px] font-medium">{compact(viewers)}</Text>
          </View>
        </View>
        <Pressable
          hitSlop={8}
          className="bg-black/55 rounded-full w-9 h-9 items-center justify-center"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          accessibilityLabel="Close live stream"
        >
          <AppIcon name="close" size={20} color="#fff" />
        </Pressable>
      </View>
    </>
  );
}

/** Host info row shown at the bottom-left of the live room. */
export function StreamHostRow({ stream }: { stream: StreamInfo }) {
  const { following, toggle } = useFollow(stream.host.id);
  return (
    <View className="flex-row items-center gap-3">
      <Avatar author={stream.host} size={40} ring="gold" />
      <View className="flex-1">
        <View className="flex-row items-center gap-1">
          <Text className="text-white font-semibold" numberOfLines={1}>
            {stream.host.name}
          </Text>
          {stream.host.verified ? (
            <AppIcon name="verified" size={14} color={colors.gold.light} filled />
          ) : null}
        </View>
        <Text className="text-white/70 text-xs" numberOfLines={1}>
          {stream.title} · {relativeTime(stream.startedAt)}
        </Text>
      </View>
      <Pressable
        className="rounded-full px-4 py-1.5"
        style={{ backgroundColor: following ? "rgba(255,255,255,0.15)" : "#fff" }}
        onPress={toggle}
      >
        <Text className="font-semibold text-sm" style={{ color: following ? "#fff" : colors.brand.deep }}>
          {following ? "Following" : "Follow"}
        </Text>
      </Pressable>
    </View>
  );
}
