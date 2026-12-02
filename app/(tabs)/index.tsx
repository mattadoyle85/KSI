import { useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Icon } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { StoryRail } from "@/features/feed/StoryRail";
import { PostCard } from "@/features/feed/PostCard";
import { useFeed } from "@/features/feed/useFeed";
import type { FeedItem } from "@/features/feed/types";

export default function Home() {
  const insets = useSafeAreaInsets();
  const {
    items,
    stories,
    loading,
    refreshing,
    usingSampleData,
    loadingMore,
    refresh,
    loadMore,
  } = useFeed();

  const renderItem = useCallback(
    ({ item }: { item: FeedItem }) => <PostCard item={item} />,
    []
  );

  return (
    <View className="flex-1 bg-canvas-light dark:bg-canvas-dark" style={{ paddingTop: insets.top }}>
      {/* Top bar */}
      <View className="flex-row items-center justify-between px-4 h-12">
        <Text className="font-display text-2xl text-brand dark:text-gold-light">KSI</Text>
        <View className="flex-row items-center gap-5">
          <Pressable hitSlop={8} onPress={() => router.push("/(tabs)/discover")}>
            <Icon name="search" size={24} color={colors.text.muted} />
          </Pressable>
          <Pressable hitSlop={8} onPress={() => {}}>
            <View>
              <Icon name="notifications" size={24} color={colors.text.muted} />
              <View className="absolute -top-1 -right-1 bg-danger rounded-full w-2.5 h-2.5" />
            </View>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand.DEFAULT} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={colors.brand.DEFAULT}
              colors={[colors.brand.DEFAULT]}
            />
          }
          onEndReachedThreshold={0.5}
          onEndReached={loadMore}
          ListHeaderComponent={
            <View>
              <StoryRail stories={stories} />
              {usingSampleData ? (
                <View className="bg-gold/10 px-4 py-2 flex-row items-center gap-2">
                  <Icon name="info" size={16} color={colors.gold.DEFAULT} />
                  <Text className="text-xs text-text-muted flex-1">
                    Showing sample data — set EXPO_PUBLIC_API_URL to load the real feed.
                  </Text>
                </View>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <View className="items-center justify-center py-24 px-8 gap-2">
              <Icon name="forum" size={40} color={colors.text.muted} />
              <Text className="font-display text-xl text-text-light dark:text-text-dark">
                Your feed is quiet
              </Text>
              <Text className="text-center text-text-muted">
                Follow people and charities to see their posts, campaigns and live streams here.
              </Text>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View className="py-6">
                <ActivityIndicator color={colors.brand.DEFAULT} />
              </View>
            ) : (
              <View className="h-6" />
            )
          }
        />
      )}
    </View>
  );
}
