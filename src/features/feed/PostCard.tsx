import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VideoPlayer } from "@/components/VideoPlayer";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { relativeTime, compact, money, colorFromId } from "@/lib/format";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { confirmReport } from "@/features/social/report";
import type { FeedItem } from "./types";

const VERIFIED_BLUE = "#5b7cf0";

/** The media block (contained portrait, rounded) with sound toggle + overlays. */
function Media({ item }: { item: FeedItem }) {
  const [muted, setMuted] = useState(true);
  const videoUrl = item.kind === "post" ? item.videoUrl : undefined;
  const uri = item.kind === "post" ? item.imageUrl : item.kind === "live" ? item.thumbnailUrl : undefined;
  const isVideoish = item.kind === "live" || !!videoUrl;
  const onPress = item.kind === "live" ? () => router.push(`/live/${item.streamId}`) : item.kind === "campaign" ? () => router.push(`/campaign/${item.campaignId}`) : undefined;

  return (
    <Pressable className="mx-3 rounded-2xl overflow-hidden bg-brand-deep" style={{ aspectRatio: 4 / 5 }} onPress={onPress}>
      {videoUrl ? (
        <VideoPlayer url={videoUrl} poster={uri} muted={muted} style={{ width: "100%", height: "100%" }} />
      ) : uri ? (
        <Image source={{ uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      ) : (
        <View className="flex-1 items-center justify-center" style={{ backgroundColor: colorFromId(item.id) + "22" }}>
          <AppIcon name={item.kind === "live" ? "live" : item.kind === "campaign" ? "give" : "comment"} size={56} color={colorFromId(item.id)} />
        </View>
      )}

      {item.kind === "live" ? (
        <View className="absolute top-3 left-3 flex-row items-center bg-danger px-2 py-1 rounded-full gap-1.5">
          <View className="w-1.5 h-1.5 rounded-full bg-white" />
          <Text className="text-white text-[11px] font-bold">LIVE</Text>
        </View>
      ) : null}

      {item.kind === "campaign" ? (
        <View className="absolute bottom-0 left-0 right-0 p-3 bg-black/40">
          <Text className="text-white font-semibold" numberOfLines={1}>{item.title}</Text>
          <View className="h-1.5 rounded-full bg-white/25 overflow-hidden mt-1.5">
            <View className="h-full bg-gold" style={{ width: `${Math.min(100, Math.round((item.raised / item.goal) * 100))}%` }} />
          </View>
        </View>
      ) : null}

      {isVideoish ? (
        <Pressable
          className="absolute bottom-3 right-3 bg-black/45 rounded-full w-9 h-9 items-center justify-center"
          onPress={() => setMuted((m) => !m)}
        >
          <AppIcon name="mute" size={18} color="#fff" filled />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

function Action({ icon, count, active, onPress }: { icon: IconName; count?: number; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable className="flex-row items-center gap-1.5" hitSlop={6} onPress={onPress}>
      <AppIcon name={icon} size={26} color={active ? colors.danger : colors.text.dark} filled={active} />
      {count != null ? <Text className="text-sm text-text-dark">{compact(count)}</Text> : null}
    </Pressable>
  );
}

export function PostCard({ item }: { item: FeedItem }) {
  const a = item.author;
  const [liked, setLiked] = useState(!!item.prayed);
  const [likeCount, setLikeCount] = useState(item.prayerCount);
  const campaignId = item.kind === "campaign" ? item.campaignId : undefined;

  const toggleLike = async () => {
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => Math.max(0, c + (next ? 1 : -1))); // optimistic
    if (!env.hasBackend || item.kind !== "post") return;
    try {
      const r = await api.post<{ liked: boolean; likeCount: number }>(`/posts/${item.id}/like`);
      setLiked(r.liked);
      setLikeCount(r.likeCount);
    } catch {
      setLiked(!next);
      setLikeCount((c) => Math.max(0, c + (next ? -1 : 1)));
    }
  };

  const onMore = () => {
    const kind = item.kind === "campaign" ? "campaign" : "post";
    confirmReport(kind, item.id, item.kind === "campaign" ? "this campaign" : "this post");
  };

  return (
    <View className="pb-2 pt-3">
      {/* Header */}
      <View className="flex-row items-center px-4 gap-3 pb-3">
        <Pressable onPress={() => router.push(`/u/${a.id}`)}>
          <Avatar author={a} size={40} ring={a.isLive ? "gold" : "none"} />
        </Pressable>
        <Pressable className="flex-1" onPress={() => router.push(`/u/${a.id}`)}>
          <View className="flex-row items-center gap-1">
            <Text className="font-semibold text-text-dark">{a.name}</Text>
            {a.verified ? <AppIcon name="verified" size={14} color={VERIFIED_BLUE} filled /> : null}
          </View>
          <Text className="text-xs text-text-muted">{relativeTime(item.createdAt)}</Text>
        </Pressable>
        <Pressable hitSlop={8} onPress={onMore}>
          <AppIcon name="more" size={22} color={colors.text.dark} />
        </Pressable>
      </View>

      <Media item={item} />

      {/* Action row: like / comment / share / save ........ Give */}
      <View className="flex-row items-center px-4 py-3 gap-5">
        <Action icon="heart" count={likeCount} active={liked} onPress={toggleLike} />
        <Action icon="comment" onPress={() => router.push(`/comments/${item.id}`)} />
        <Action icon="share" />
        <Action icon="bookmark" />
        <View className="flex-1" />
        <Pressable
          className="flex-row items-center gap-1.5 bg-gold rounded-full pl-3 pr-4 py-2"
          onPress={() => router.push(`/give/${campaignId ?? item.id}`)}
        >
          <AppIcon name="heart" size={16} color="#0a1410" filled />
          <Text className="text-brand-deep font-bold">Give</Text>
        </Pressable>
      </View>

      {/* Caption + comments preview */}
      <View className="px-4 gap-1">
        {item.kind === "campaign" ? (
          <Text className="text-[15px]">
            <Text className="font-semibold text-gold">{money(item.raised, item.currency)} raised</Text>
            <Text className="text-text-muted"> of {money(item.goal, item.currency)}</Text>
          </Text>
        ) : null}
        {item.caption ? (
          <Text className="text-[15px] leading-5 text-text-dark">
            <Text className="font-semibold">{a.name} </Text>
            {item.caption}
          </Text>
        ) : null}
        {item.commentCount > 0 ? (
          <Pressable onPress={() => router.push(`/comments/${item.id}`)}>
            <Text className="text-sm text-text-muted mt-0.5">
              View all {compact(item.commentCount)} comments
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
