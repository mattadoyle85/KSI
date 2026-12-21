import { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { money, colorFromId } from "@/lib/format";
import { type AppNotification, type NotificationType, type NotificationGroup, GROUP_LABELS } from "@/features/activity/sample";
import { useNotifications, useMyGiving } from "@/features/activity/useActivity";

const BADGE: Record<NotificationType, { icon: IconName; color: string }> = {
  like: { icon: "heart", color: colors.danger },
  comment: { icon: "comment", color: colors.brand.bright },
  follow: { icon: "profile", color: "#5b7cf0" },
  gift: { icon: "give", color: colors.gold.DEFAULT },
  charity_approved: { icon: "give", color: colors.brand.bright },
};

/** Where a notification row navigates when tapped. */
function targetRoute(n: AppNotification): string {
  if (n.target?.startsWith("org:")) return "/organisations/dashboard";
  if (n.target?.startsWith("post:")) return `/p/${n.target.slice("post:".length)}`;
  return `/u/${n.actor.id}`;
}

/** Follow-back button on follow notifications (local toggle in the demo). */
function FollowButton() {
  const tc = useThemeColors();
  const [following, setFollowing] = useState(false);
  return (
    <Pressable
      onPress={() => setFollowing((v) => !v)}
      style={{
        paddingHorizontal: 16,
        height: 32,
        borderRadius: 8,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: following ? "transparent" : colors.brand.bright,
        borderWidth: following ? 1 : 0,
        borderColor: tc.border,
      }}
    >
      <Text style={{ color: following ? tc.foreground : colors.brand.deep, fontWeight: "700", fontSize: 13 }}>
        {following ? "Following" : "Follow"}
      </Text>
    </Pressable>
  );
}

/** Stand-in post thumbnail for like/comment rows (demo has no real media). */
function Thumb({ id }: { id: string }) {
  return (
    <View style={{ width: 44, height: 44, borderRadius: 6, overflow: "hidden", backgroundColor: colorFromId(id) + "33", alignItems: "center", justifyContent: "center" }}>
      <AppIcon name="image" size={16} color={colorFromId(id)} />
    </View>
  );
}

function NotificationRow({ n }: { n: AppNotification }) {
  const tc = useThemeColors();
  const b = BADGE[n.type];
  // System notifications (no real actor) read as a standalone line with a
  // branded icon tile instead of an avatar + "{name}" prefix.
  const isSystem = n.type === "charity_approved";
  return (
    <Pressable
      className="flex-row items-center gap-3 px-4 py-3"
      style={{ backgroundColor: n.unread ? colors.brand.bright + "14" : "transparent" }}
      onPress={() => router.push(targetRoute(n) as never)}
    >
      {isSystem ? (
        <View className="w-11 h-11 rounded-full items-center justify-center" style={{ backgroundColor: b.color + "22" }}>
          <AppIcon name={b.icon} size={22} color={b.color} filled />
        </View>
      ) : (
        <View>
          <Avatar author={n.actor} size={44} />
          <View
            className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full items-center justify-center border-2 border-background"
            style={{ backgroundColor: b.color }}
          >
            <AppIcon name={b.icon} size={11} color="#0a1410" filled />
          </View>
        </View>
      )}
      <Text className="flex-1 text-[15px] text-foreground">
        {isSystem ? null : <Text className="font-semibold">{n.actor.name} </Text>}
        {n.text}
        <Text className="text-muted"> · {n.time}</Text>
      </Text>
      {n.type === "follow" ? <FollowButton /> : n.type === "like" || n.type === "comment" ? <Thumb id={n.id} /> : null}
    </Pressable>
  );
}

function SectionHeader({ label }: { label: string }) {
  return <Text className="px-4 pt-4 pb-1 text-base font-bold text-foreground">{label}</Text>;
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
  const tc = useThemeColors();
  return (
    <View className="items-center justify-center py-24 px-8 gap-3">
      <View className="w-20 h-20 rounded-full items-center justify-center bg-foreground/5">
        <AppIcon name={icon} size={30} color={tc.muted} />
      </View>
      <Text className="font-semibold text-lg text-foreground">{title}</Text>
      <Text className="text-center text-muted">{subtitle}</Text>
      {cta ? (
        <Pressable className="rounded-full px-6 py-3 mt-2 active:opacity-90" style={{ backgroundColor: colors.brand.bright }} onPress={onCta}>
          <Text className="font-bold" style={{ color: colors.brand.deep }}>{cta}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function Activity() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  // Deep-linkable: /activity?tab=giving opens "My giving" (used by the profile menu).
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<"notifications" | "giving">(params.tab === "giving" ? "giving" : "notifications");
  const { notifications, markAllRead } = useNotifications();
  const gifts = useMyGiving();

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12">
        <Pressable
          hitSlop={8}
          className="w-9 h-9 items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
        >
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="flex-1 font-display text-2xl text-foreground ml-1">Activity</Text>
        {tab === "notifications" ? (
          <Pressable hitSlop={8} onPress={markAllRead}>
            <Text className="font-semibold text-accentText">
              Mark all read
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Tabs */}
      <View className="flex-row border-b border-border">
        {(["notifications", "giving"] as const).map((t) => {
          const active = t === tab;
          return (
            <Pressable key={t} className="flex-1 items-center pb-3 pt-1" onPress={() => setTab(t)}>
              <Text
                className={active ? "font-semibold" : "font-medium"}
                style={{ color: active ? tc.foreground : tc.muted }}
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
            (["today", "week", "earlier"] as NotificationGroup[]).map((g) => {
              const rows = notifications.filter((n) => n.group === g);
              if (!rows.length) return null;
              return (
                <View key={g}>
                  <SectionHeader label={GROUP_LABELS[g]} />
                  {rows.map((n) => <NotificationRow key={n.id} n={n} />)}
                </View>
              );
            })
          ) : (
            <EmptyState icon="bell" title="No notifications yet" subtitle="Likes, comments and new followers show here." />
          )
        ) : gifts.length ? (
          gifts.map((g) => (
            <View key={g.id} className="flex-row items-center justify-between px-4 py-3">
              <View>
                <Text className="font-semibold text-foreground">{g.campaign}</Text>
                <Text className="text-sm text-muted">{g.charity} · {g.date}</Text>
              </View>
              <Text className="font-bold text-money">{money(g.amount, g.currency, { cents: true })}</Text>
            </View>
          ))
        ) : (
          <EmptyState
            icon="heart"
            title="Your first gift awaits"
            subtitle="Your gifts and receipts show here."
            cta="Find a cause"
            onCta={() => router.push("/(tabs)/search?seg=Campaigns")}
          />
        )}
      </ScrollView>
    </View>
  );
}
