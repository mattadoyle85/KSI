import { useCallback } from "react";
import { View, Text, FlatList, RefreshControl, Pressable, useWindowDimensions } from "react-native";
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
import { useFeed } from "@/features/feed/useFeed";
import { useUnreadCount } from "@/features/activity/useUnread";
import { useUnreadDMs } from "@/features/messages/useMessages";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { WIDE_BREAKPOINT } from "@/components/ResponsiveTabBar";
import type { FeedItem } from "@/features/feed/types";

// Instagram-style fixed feed column: media is capped to this width and centred
// rather than stretched to fill a tablet / desktop screen.
const FEED_MAX = 470;

export default function Home() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_BREAKPOINT;
  const { items, loading, refreshing, refresh, loadMore, stories, error } = useFeed();
  const unread = useUnreadCount();
  const dmUnread = useUnreadDMs();
  const { user } = useAuth();
  const me = { id: user?.id ?? "demo", name: user?.name ?? "Demo User", handle: "you" };

  const renderItem = useCallback(({ item }: { item: FeedItem }) => <PostCard item={item} />, []);

  const empty =
    error === "signin" ? (
      <SignInPrompt icon="home" title="Sign in to see your feed" body="You can still look around Discover without an account." />
    ) : error === "failed" ? (
      <EmptyState icon="home" title="Couldn't load your feed" body="Check your connection and try again." action={{ label: "Try again", onPress: refresh }} />
    ) : (
      <EmptyState icon="home" title="No posts yet" body="Posts from the people and ministries you follow will show here." action={{ label: "Discover", onPress: () => router.push("/(tabs)/search") }} />
    );

  const feed = loading ? (
    <FeedSkeleton />
  ) : (
    <FlatList
      data={items}
      keyExtractor={(it) => it.id}
      renderItem={renderItem}
      ListHeaderComponent={error === "signin" ? null : <StoryRail stories={stories} me={me} />}
      ListEmptyComponent={empty}
      showsVerticalScrollIndicator={false}
      ItemSeparatorComponent={() => <View className="h-px bg-border" />}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={tc.foreground} colors={[colors.brand.bright]} />
      }
      onEndReachedThreshold={0.5}
      onEndReached={loadMore}
      contentContainerStyle={{ paddingBottom: 110 }}
      style={{ flex: 1, width: "100%", maxWidth: FEED_MAX, alignSelf: "center" }}
    />
  );

  // Wide web: Instagram-style centered feed with a right suggestions column.
  if (wide) {
    return (
      <View className="flex-1 bg-background items-center" style={{ paddingTop: insets.top }}>
        <View style={{ flex: 1, flexDirection: "row", width: "100%", maxWidth: 935, gap: 32, paddingHorizontal: 20 }}>
          <View style={{ flex: 1, maxWidth: FEED_MAX, minWidth: 0 }}>{feed}</View>
          <View style={{ width: 320 }}>
            <SuggestionsColumn />
          </View>
        </View>
      </View>
    );
  }

  // Phones: top bar + full-width feed (the pill nav floats over it).
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-4 h-14 border-b border-border">
        <View className="flex-row items-center gap-2.5">
          <Image source={require("../../assets/icon-ks.png")} style={{ width: 34, height: 34, borderRadius: 8 }} contentFit="cover" />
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
      {feed}
    </View>
  );
}
