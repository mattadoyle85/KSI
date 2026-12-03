import { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { money } from "@/lib/format";
import {
  sampleNotifications,
  sampleGifts,
  type AppNotification,
  type NotificationType,
} from "@/features/activity/sample";

const BADGE: Record<NotificationType, { icon: IconName; color: string }> = {
  like: { icon: "heart", color: colors.danger },
  comment: { icon: "comment", color: colors.brand.bright },
  follow: { icon: "profile", color: "#5b7cf0" },
  gift: { icon: "give", color: colors.gold.DEFAULT },
};

function NotificationRow({ n }: { n: AppNotification }) {
  const b = BADGE[n.type];
  return (
    <Pressable className="flex-row items-center gap-3 px-4 py-3" onPress={() => router.push(`/u/${n.actor.id}`)}>
      <View>
        <Avatar author={n.actor} size={44} />
        <View
          className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full items-center justify-center border-2 border-canvas-dark"
          style={{ backgroundColor: b.color }}
        >
          <AppIcon name={b.icon} size={11} color="#0a1410" filled />
        </View>
      </View>
      <Text className="flex-1 text-[15px] text-text-dark">
        <Text className="font-semibold">{n.actor.name} </Text>
        {n.text}
        <Text className="text-text-muted"> · {n.time}</Text>
      </Text>
      {n.unread ? <View className="w-2 h-2 rounded-full bg-brand-bright" /> : null}
    </Pressable>
  );
}

function EmptyState({
  icon,
  title,
  subtitle,
  cta,
  onCta,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  cta?: string;
  onCta?: () => void;
}) {
  return (
    <View className="items-center justify-center py-24 px-8 gap-3">
      <View className="w-20 h-20 rounded-full items-center justify-center bg-white/5">
        <AppIcon name={icon} size={30} color={colors.text.muted} />
      </View>
      <Text className="font-semibold text-lg text-text-dark">{title}</Text>
      <Text className="text-center text-text-muted">{subtitle}</Text>
      {cta ? (
        <Pressable className="bg-gold rounded-full px-6 py-3 mt-2" onPress={onCta}>
          <Text className="text-brand-deep font-bold">{cta}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function Activity() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"notifications" | "giving">("notifications");
  const [notifications, setNotifications] = useState(sampleNotifications);

  return (
    <View className="flex-1 bg-canvas-dark" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12">
        <Pressable
          hitSlop={8}
          className="w-9 h-9 items-center justify-center"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
        >
          <AppIcon name="back" size={24} color={colors.text.dark} />
        </Pressable>
        <Text className="flex-1 font-display text-2xl text-text-dark ml-1">Activity</Text>
        {tab === "notifications" ? (
          <Pressable hitSlop={8} onPress={() => setNotifications((ns) => ns.map((n) => ({ ...n, unread: false })))}>
            <Text className="font-semibold" style={{ color: colors.brand.bright }}>
              Mark all read
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Tabs */}
      <View className="flex-row border-b border-brand-100">
        {(["notifications", "giving"] as const).map((t) => {
          const active = t === tab;
          return (
            <Pressable key={t} className="flex-1 items-center pb-3 pt-1" onPress={() => setTab(t)}>
              <Text
                className={active ? "font-semibold" : "font-medium"}
                style={{ color: active ? colors.text.dark : colors.text.muted }}
              >
                {t === "notifications" ? "Notifications" : "My giving"}
              </Text>
              {active ? (
                <View className="absolute bottom-0 h-0.5 w-28 rounded-full" style={{ backgroundColor: colors.brand.bright }} />
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
        {tab === "notifications" ? (
          notifications.length ? (
            notifications.map((n) => <NotificationRow key={n.id} n={n} />)
          ) : (
            <EmptyState icon="bell" title="No notifications yet" subtitle="Likes, comments and new followers show here." />
          )
        ) : sampleGifts.length ? (
          sampleGifts.map((g) => (
            <View key={g.id} className="flex-row items-center justify-between px-4 py-3">
              <View>
                <Text className="font-semibold text-text-dark">{g.campaign}</Text>
                <Text className="text-sm text-text-muted">{g.charity} · {g.date}</Text>
              </View>
              <Text className="font-bold text-gold">{money(g.amount, g.currency, { cents: true })}</Text>
            </View>
          ))
        ) : (
          <EmptyState
            icon="heart"
            title="Your first gift awaits"
            subtitle="Your gifts and receipts show here."
            cta="Find a cause"
            onCta={() => router.replace("/(tabs)/search")}
          />
        )}
      </ScrollView>
    </View>
  );
}
