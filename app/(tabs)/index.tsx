import { useCallback, useState } from "react";
import { View, Text, FlatList, RefreshControl, Pressable, ActivityIndicator, Platform, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { EmptyState, SignInPrompt } from "@/components/EmptyState";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { PostCard } from "@/features/feed/PostCard";
import { StoryRail } from "@/features/feed/StoryRail";
import { FeedSkeleton } from "@/features/feed/FeedSkeleton";
import { SuggestionsColumn } from "@/features/feed/SuggestionsColumn";
import { AssistantButton } from "@/features/assistant/AssistantButton";
import { FinishPayoutsBanner } from "@/features/connect/FinishPayoutsBanner";
import { useFeed } from "@/features/feed/useFeed";
import { useTopicsFeed } from "@/features/feed/useTopicsFeed";
import { useUnreadCount } from "@/features/activity/useUnread";
import { useUnreadDMs } from "@/features/messages/useMessages";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { RAIL_BREAKPOINT, WIDE_BREAKPOINT } from "@/components/ResponsiveTabBar";
import type { FeedItem } from "@/features/feed/types";

// Instagram-style fixed feed column: media is capped to this width and centred
// rather than stretched to fill a tablet / desktop screen.
const FEED_MAX = 470;

type FeedMode = "foryou" | "topics";

/** "For you" / "Topics" segmented control (mirrors the profile tabs' underline). */
function FeedModeTabs({ mode, onChange }: { mode: FeedMode; onChange: (m: FeedMode) => void }) {
  const tc = useThemeColors();
  const tabs: { key: FeedMode; label: string }[] = [
    { key: "foryou", label: "For you" },
    { key: "topics", label: "Topics" },
  ];
  return (
    <View className="flex-row border-b border-border">
      {tabs.map((t) => {
        const active = t.key === mode;
        return (
          <Pressable
            key={t.key}
            className="flex-1 items-center py-3"
            onPress={() => onChange(t.key)}
            accessibilityRole="button"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: active }}
          >
            <Text className="text-[15px]" style={{ color: active ? tc.foreground : tc.muted, fontWeight: active ? "700" : "500" }}>
              {t.label}
            </Text>
            {active ? <View className="absolute bottom-0 h-0.5 w-14 rounded-full" style={{ backgroundColor: colors.brand.bright }} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Web-only refresh affordance. react-native-web's RefreshControl renders nothing
 * and never fires onRefresh (no pull gesture on the web), so the pull-to-refresh
 * wired on the FlatList is a no-op there. This gives the web a visible way to
 * reload the feed and shows a spinner while it's refreshing. Native keeps the
 * platform pull-to-refresh and never renders this.
 */
function WebRefreshBar({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) {
  const tc = useThemeColors();
  if (Platform.OS !== "web") return null;
  return (
    <View className="items-center py-2">
      <Pressable
        onPress={onRefresh}
        disabled={refreshing}
        accessibilityRole="button"
        accessibilityLabel="Refresh feed"
        accessibilityState={{ busy: refreshing }}
        className="flex-row items-center gap-2 rounded-full px-3.5 py-1.5"
        style={{ borderWidth: 1, borderColor: tc.border, backgroundColor: tc.foreground + "0a" }}
      >
        {refreshing ? (
          <ActivityIndicator size="small" color={colors.brand.bright} />
        ) : (
          <AppIcon name="refresh" size={15} color={colors.brand.bright} />
        )}
        <Text className="text-[13px] font-semibold" style={{ color: tc.foreground }}>
          {refreshing ? "Refreshing…" : "Refresh"}
        </Text>
      </Pressable>
    </View>
  );
}

export default function Home() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Two bands above phones: `rail` (≥ RAIL_BREAKPOINT) swaps the phone layout
  // for the rail + a centred feed column; `showSuggestions` (≥ WIDE_BREAKPOINT)
  // additionally brings in the 320pt suggestions sidebar (only wide enough then).
  const rail = width >= RAIL_BREAKPOINT;
  const showSuggestions = width >= WIDE_BREAKPOINT;
  const [mode, setMode] = useState<FeedMode>("foryou");

  const forYou = useFeed();
  const topics = useTopicsFeed(mode === "topics");
  const unread = useUnreadCount();
  const dmUnread = useUnreadDMs();
  const { user } = useAuth();
  const me = { id: user?.id ?? "demo", name: user?.name ?? "Demo User", handle: user?.handle ?? "you", avatarUrl: user?.avatarUrl };

  const renderItem = useCallback(({ item }: { item: FeedItem }) => <PostCard item={item} />, []);

  // Which data source is showing.
  const src = mode === "foryou" ? forYou : topics;

  const forYouEmpty =
    forYou.error === "signin" ? (
      <SignInPrompt icon="home" title="Sign in to see your feed" body="You can still look around Discover without an account." />
    ) : forYou.error === "failed" ? (
      <EmptyState icon="home" title="Couldn't load your feed" body="Check your connection and try again." action={{ label: "Try again", onPress: forYou.refresh }} />
    ) : (
      <EmptyState icon="home" title="No posts yet" body="Posts from the people and ministries you follow will show here." action={{ label: "Discover", onPress: () => router.push("/(tabs)/search") }} />
    );

  const topicsEmpty = topics.needsTopics ? (
    <EmptyState icon="sparkles" title="Choose your topics" body="Pick three or more topics and your Topics feed will follow them." action={{ label: "Choose topics", onPress: () => router.push("/settings/topics" as never) }} />
  ) : topics.error === "signin" ? (
    <SignInPrompt icon="home" title="Sign in to see your topics" body="Sign in to follow topics and see posts about them." />
  ) : topics.error === "failed" ? (
    <EmptyState icon="home" title="Couldn't load your topics" body="Check your connection and try again." action={{ label: "Try again", onPress: topics.refresh }} />
  ) : (
    <EmptyState icon="sparkles" title="Nothing here yet" body="No recent posts in your topics. Try adding a few more in Settings → Your topics." action={{ label: "Edit topics", onPress: () => router.push("/settings/topics" as never) }} />
  );

  const feed = src.loading ? (
    <FeedSkeleton />
  ) : (
    <>
      <WebRefreshBar refreshing={src.refreshing} onRefresh={src.refresh} />
      <FlatList
      data={src.items}
      keyExtractor={(it) => it.id}
      renderItem={renderItem}
      ListHeaderComponent={mode === "foryou" && forYou.error !== "signin" ? <StoryRail stories={forYou.stories} me={me} /> : null}
      ListEmptyComponent={mode === "foryou" ? forYouEmpty : topicsEmpty}
      showsVerticalScrollIndicator={false}
      ItemSeparatorComponent={() => <View className="h-px bg-border" />}
      refreshControl={<RefreshControl refreshing={src.refreshing} onRefresh={src.refresh} tintColor={tc.foreground} colors={[colors.brand.bright]} />}
      onEndReachedThreshold={0.5}
      onEndReached={src.loadMore}
      contentContainerStyle={{ paddingBottom: 110 }}
      style={{ flex: 1, width: "100%", maxWidth: FEED_MAX, alignSelf: "center" }}
      />
    </>
  );

  // Rail band and up: Instagram-style centred feed. The suggestions column only
  // joins once there's room for it (showSuggestions); on an unfolded foldable /
  // small tablet it's a single centred feed column next to the rail.
  if (rail) {
    return (
      <View className="flex-1 bg-background items-center" style={{ paddingTop: insets.top }}>
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            width: "100%",
            // With the sidebar: the full 935 three-up layout. Without it: just
            // the feed column (+40 for the gutters) so it sits centred, not stretched.
            maxWidth: showSuggestions ? 935 : FEED_MAX + 40,
            gap: showSuggestions ? 32 : 0,
            paddingHorizontal: 20,
          }}
        >
          <View style={{ flex: 1, maxWidth: FEED_MAX, minWidth: 0 }}>
            <FeedModeTabs mode={mode} onChange={setMode} />
            <FinishPayoutsBanner />
            {feed}
          </View>
          {showSuggestions ? (
            <View style={{ width: 320 }}>
              <SuggestionsColumn />
            </View>
          ) : null}
        </View>
      </View>
    );
  }

  // Phones: top bar + full-width feed (the pill nav floats over it).
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-4 h-14 border-b border-border">
        <View className="flex-row items-center gap-2.5">
          <Image source={require("../../assets/icon-ks-blue.png")} style={{ width: 34, height: 34, borderRadius: 8 }} contentFit="cover" />
          <Text className="font-display text-2xl text-foreground">Kingdom Seed</Text>
        </View>
        <View className="flex-row items-center gap-4">
          {env.sampleContent ? <AssistantButton color={tc.foreground} /> : null}
          <Pressable hitSlop={8} onPress={() => router.push("/activity")}>
            <View>
              <AppIcon name="bell" size={24} color={tc.foreground} />
              {unread > 0 ? (
                <View className="absolute -top-1.5 -right-1.5 bg-danger rounded-full min-w-[16px] h-4 px-1 items-center justify-center">
                  <Text className="text-white text-[10px] font-bold">{unread > 9 ? "9+" : unread}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
          <Pressable hitSlop={8} onPress={() => router.push("/messages")} accessibilityLabel="Messages">
            <View>
              <AppIcon name="send" size={23} color={tc.foreground} />
              {dmUnread > 0 ? (
                <View className="absolute -top-1.5 -right-1.5 bg-danger rounded-full min-w-[16px] h-4 px-1 items-center justify-center">
                  <Text className="text-white text-[10px] font-bold">{dmUnread > 9 ? "9+" : dmUnread}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        </View>
      </View>
      <FeedModeTabs mode={mode} onChange={setMode} />
      <FinishPayoutsBanner />
      {feed}
    </View>
  );
}
