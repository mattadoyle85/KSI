import { View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { GlassOverlayFill, glassOverlayRim, glassOverlayContent } from "@/components/GlassOverlayButton";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { ActionRail, type RailAction } from "@/components/ActionRail";
import { colors } from "@/theme/colors";
import { relativeTime, money, compact, colorFromId } from "@/lib/format";
import type { FeedItem } from "./types";

/**
 * A single full-bleed feed post (Reels/TikTok-style). Media fills the screen;
 * the author sits top-left, the action rail (gold Give + like/comment/share)
 * runs down the right, and the caption + any CTA sit bottom-left.
 */
export function FeedPost({ item, height }: { item: FeedItem; height: number }) {
  const a = item.author;
  const campaignId = item.kind === "campaign" ? item.campaignId : undefined;
  const mediaUri =
    item.kind === "post" ? item.imageUrl : item.kind === "live" ? item.thumbnailUrl : undefined;

  const actions: RailAction[] = [
    { key: "give", icon: "give", label: "Give", gold: true, onPress: () => router.push(`/give/${campaignId ?? item.id}`) },
    { key: "like", icon: "heart", count: item.prayerCount, active: item.prayed },
    { key: "comment", icon: "comment", count: item.commentCount },
    { key: "share", icon: "share", count: item.shareCount },
    { key: "save", icon: "bookmark", label: "Save" },
  ];

  return (
    <View style={{ height }} className="w-full bg-brand-deep">
      {/* Media */}
      {mediaUri ? (
        <Image source={{ uri: mediaUri }} style={{ width: "100%", height }} contentFit="cover" />
      ) : (
        <View className="absolute inset-0 items-center justify-center" style={{ backgroundColor: colorFromId(item.id) + "26" }}>
          <AppIcon name={item.kind === "live" ? "live" : item.kind === "campaign" ? "give" : "comment"} size={64} color={colorFromId(item.id)} />
        </View>
      )}

      {/* Top scrim + author */}
      <View className="absolute top-0 left-0 right-0 pt-3 px-4 pb-6" style={{ backgroundColor: "rgba(0,0,0,0.25)" }}>
        <View className="flex-row items-center gap-3">
          <Pressable onPress={() => router.push(`/u/${a.id}`)} accessibilityRole="button" accessibilityLabel={`${a.name}, profile`}>
            <Avatar author={a} size={40} ring={a.isLive ? "gold" : "none"} />
          </Pressable>
          <Pressable className="flex-1" onPress={() => router.push(`/u/${a.id}`)}>
            <View className="flex-row items-center gap-1">
              <Text className="text-white font-semibold">{a.name}</Text>
              {a.verified ? <VerifiedBadge size={14} /> : null}
            </View>
            <Text className="text-white/70 text-xs">@{a.handle} · {relativeTime(item.createdAt)}</Text>
          </Pressable>
          {item.kind === "live" ? (
            <View className="flex-row items-center bg-danger px-2 py-1 rounded-full gap-1.5">
              <View className="w-1.5 h-1.5 rounded-full bg-white" />
              <Text className="text-white text-[11px] font-bold">LIVE</Text>
            </View>
          ) : (
            <Pressable className="bg-white/90 rounded-full px-4 py-1.5">
              <Text className="text-brand-deep font-semibold text-sm">Follow</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Right action rail */}
      <View className="absolute right-3 bottom-32">
        <ActionRail actions={actions} />
      </View>

      {/* Bottom caption + CTA */}
      <View className="absolute left-0 right-16 bottom-6 px-4 gap-2">
        {item.caption ? (
          <Text className="text-white text-[15px] leading-5" numberOfLines={3}>
            {item.caption}
          </Text>
        ) : null}

        {item.kind === "campaign" ? (
          <Pressable
            className="mt-1 rounded-2xl overflow-hidden"
            style={glassOverlayRim}
            onPress={() => router.push(`/campaign/${item.campaignId}`)}
          >
            <GlassOverlayFill />
            <View className="p-3 gap-2" style={glassOverlayContent}>
              <Text className="text-white font-semibold" numberOfLines={1}>{item.title}</Text>
              <View className="h-1.5 rounded-full bg-white/25 overflow-hidden">
                <View className="h-full bg-gold" style={{ width: `${Math.min(100, Math.round((item.raised / item.goal) * 100))}%` }} />
              </View>
              <Text className="text-white/80 text-xs">
                {money(item.raised, item.currency)} raised of {money(item.goal, item.currency)}
              </Text>
            </View>
          </Pressable>
        ) : null}

        {item.kind === "live" ? (
          <Pressable
            className="mt-1 self-start rounded-full overflow-hidden"
            style={glassOverlayRim}
            onPress={() => router.push(`/live/${item.streamId}`)}
          >
            <GlassOverlayFill />
            <View className="flex-row items-center gap-2 px-3 py-1.5" style={glassOverlayContent}>
              <AppIcon name="eye" size={14} color="#fff" filled />
              <Text className="text-white text-xs font-medium">{compact(item.viewers)} watching · Tap to join</Text>
            </View>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
