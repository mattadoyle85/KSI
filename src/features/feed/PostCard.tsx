import { View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { relativeTime, compact, money, colorFromId } from "@/lib/format";
import type { FeedItem } from "./types";

function Header({ item }: { item: FeedItem }) {
  const a = item.author;
  return (
    <View className="flex-row items-center px-4 pt-3 gap-3">
      <Pressable onPress={() => router.push(`/u/${a.id}`)}>
        <Avatar author={a} size={44} ring={a.isLive ? "gold" : "none"} />
      </Pressable>
      <Pressable className="flex-1" onPress={() => router.push(`/u/${a.id}`)}>
        <View className="flex-row items-center gap-1">
          <Text className="font-semibold text-text-light dark:text-text-dark">{a.name}</Text>
          {a.verified ? (
            <AppIcon name="verified" size={15} color={colors.brand.bright} filled />
          ) : null}
        </View>
        <Text className="text-xs text-text-muted">
          @{a.handle} · {relativeTime(item.createdAt)}
        </Text>
      </Pressable>
      <Pressable hitSlop={8} onPress={() => {}}>
        <AppIcon name="more" size={22} color={colors.text.muted} />
      </Pressable>
    </View>
  );
}

function MediaPlaceholder({ id, icon }: { id: string; icon: IconName }) {
  return (
    <View className="h-56 items-center justify-center" style={{ backgroundColor: colorFromId(id) + "22" }}>
      <AppIcon name={icon} size={52} color={colorFromId(id)} />
    </View>
  );
}

function CampaignBody({ item }: { item: Extract<FeedItem, { kind: "campaign" }> }) {
  const pct = Math.min(100, Math.round((item.raised / item.goal) * 100));
  return (
    <Pressable
      className="mx-4 mt-2 rounded-2xl overflow-hidden border border-brand-100"
      onPress={() => router.push(`/campaign/${item.campaignId}`)}
    >
      <MediaPlaceholder id={item.campaignId} icon="give" />
      <View className="p-4 gap-2">
        <Text className="font-display text-xl text-text-light dark:text-text-dark">{item.title}</Text>
        <View className="h-2 rounded-full bg-brand-100 overflow-hidden">
          <View className="h-full bg-brand-bright" style={{ width: `${pct}%` }} />
        </View>
        <View className="flex-row justify-between">
          <Text className="font-semibold text-gold">{money(item.raised, item.currency)} raised</Text>
          <Text className="text-text-muted">{pct}% of {money(item.goal, item.currency)}</Text>
        </View>
        <View className="bg-gold rounded-full py-2.5 items-center mt-1 flex-row justify-center gap-2">
          <AppIcon name="give" size={18} color="#0a1410" filled />
          <Text className="text-brand-deep font-bold">Give</Text>
        </View>
      </View>
    </Pressable>
  );
}

function LiveBody({ item }: { item: Extract<FeedItem, { kind: "live" }> }) {
  return (
    <Pressable className="mx-4 mt-2 rounded-2xl overflow-hidden" onPress={() => router.push(`/live/${item.streamId}`)}>
      <View>
        {item.thumbnailUrl ? (
          <Image source={{ uri: item.thumbnailUrl }} style={{ height: 224 }} contentFit="cover" />
        ) : (
          <MediaPlaceholder id={item.streamId} icon="live" />
        )}
        <View className="absolute top-3 left-3 flex-row items-center bg-danger px-2 py-1 rounded-full gap-1.5">
          <View className="w-1.5 h-1.5 rounded-full bg-white" />
          <Text className="text-white text-[11px] font-bold tracking-wide">LIVE</Text>
        </View>
        <View className="absolute top-3 right-3 flex-row items-center bg-black/55 px-2 py-1 rounded-full gap-1">
          <AppIcon name="eye" size={13} color="#fff" filled />
          <Text className="text-white text-[11px] font-medium">{compact(item.viewers)}</Text>
        </View>
        <View className="absolute bottom-0 left-0 right-0 p-3 bg-black/35">
          <Text className="text-white font-semibold" numberOfLines={1}>{item.title}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function Actions({ item }: { item: FeedItem }) {
  const Btn = ({ icon, count, active, label }: { icon: IconName; count?: number; active?: boolean; label: string }) => (
    <Pressable className="flex-row items-center gap-1.5" hitSlop={6} accessibilityLabel={label}>
      <AppIcon name={icon} size={22} color={active ? colors.brand.bright : colors.text.muted} filled={active} />
      {count != null ? (
        <Text className="text-sm" style={{ color: active ? colors.brand.bright : colors.text.muted }}>
          {compact(count)}
        </Text>
      ) : null}
    </Pressable>
  );
  return (
    <View className="flex-row items-center gap-6 px-4 py-3">
      <Btn icon="heart" count={item.prayerCount} active={item.prayed} label="Like" />
      <Btn icon="comment" count={item.commentCount} label="Comment" />
      <Btn icon="share" count={item.shareCount} label="Share" />
      <View className="flex-1" />
      <Btn icon="bookmark" label="Save" />
    </View>
  );
}

export function PostCard({ item }: { item: FeedItem }) {
  return (
    <View className="bg-white dark:bg-brand-deep border-b border-brand-100 pb-1">
      <Header item={item} />
      {item.caption ? (
        <Text className="px-4 pt-2 text-[15px] leading-5 text-text-light dark:text-text-dark">
          {item.caption}
        </Text>
      ) : null}

      {item.kind === "campaign" ? <CampaignBody item={item} /> : null}
      {item.kind === "live" ? <LiveBody item={item} /> : null}
      {item.kind === "post" && item.imageUrl ? (
        <Image source={{ uri: item.imageUrl }} style={{ height: 240, marginTop: 8 }} contentFit="cover" />
      ) : null}

      <Actions item={item} />
    </View>
  );
}
