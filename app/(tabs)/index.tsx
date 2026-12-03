import { useCallback, useState } from "react";
import { View, Text, FlatList, RefreshControl, ActivityIndicator, Pressable, LayoutChangeEvent } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { FeedPost } from "@/features/feed/FeedPost";
import { useFeed } from "@/features/feed/useFeed";
import type { FeedItem } from "@/features/feed/types";

export default function Home() {
  const insets = useSafeAreaInsets();
  const { items, loading, refreshing, usingSampleData, refresh, loadMore } = useFeed();
  const [areaH, setAreaH] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => setAreaH(e.nativeEvent.layout.height);

  const renderItem = useCallback(
    ({ item }: { item: FeedItem }) => <FeedPost item={item} height={areaH} />,
    [areaH]
  );

  return (
    <View className="flex-1 bg-brand-deep" style={{ paddingTop: insets.top }}>
      {/* Top bar: gold KS logo + wordmark + activity bell */}
      <View className="flex-row items-center justify-between px-4 h-14">
        <View className="flex-row items-center gap-2.5">
          <Image source={require("../../assets/icon.png")} style={{ width: 34, height: 34, borderRadius: 8 }} contentFit="cover" />
          <Text className="font-display text-2xl text-text-dark">Kingdom Seed</Text>
        </View>
        <Pressable hitSlop={8} onPress={() => router.push("/activity")}>
          <View>
            <AppIcon name="bell" size={24} color={colors.text.dark} />
            <View className="absolute -top-0.5 -right-0.5 bg-danger rounded-full w-2.5 h-2.5" />
          </View>
        </Pressable>
      </View>

      <View className="flex-1" onLayout={onLayout}>
        {loading || areaH === 0 ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={colors.brand.bright} />
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(it) => it.id}
            renderItem={renderItem}
            pagingEnabled
            snapToInterval={areaH}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#fff" colors={[colors.brand.bright]} />
            }
            onEndReachedThreshold={0.5}
            onEndReached={loadMore}
            getItemLayout={(_, index) => ({ length: areaH, offset: areaH * index, index })}
          />
        )}
      </View>
    </View>
  );
}
