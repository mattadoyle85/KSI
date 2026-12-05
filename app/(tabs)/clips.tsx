import { useRef, useState, useCallback } from "react";
import { View, Text, Pressable, FlatList, useWindowDimensions, type ViewToken } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { ActionRail } from "@/components/ActionRail";
import { Avatar } from "@/components/Avatar";
import { VideoPlayer } from "@/components/VideoPlayer";
import { useClips } from "@/features/feed/useClips";
import { useFollow } from "@/features/social/useFollow";
import { colors } from "@/theme/colors";
import type { PostItem } from "@/features/feed/types";
import { compact } from "@/lib/format";

function Clip({ item, active, height }: { item: PostItem; active: boolean; height: number }) {
  const insets = useSafeAreaInsets();
  const [muted, setMuted] = useState(true);
  const { following, toggle } = useFollow(item.author.id);

  return (
    <View style={{ height }} className="bg-black">
      {/* Video surface */}
      <View className="absolute inset-0">
        {item.videoUrl ? (
          <VideoPlayer url={item.videoUrl} poster={item.thumbnailUrl} muted={muted} active={active} style={{ flex: 1 }} />
        ) : (
          <View className="flex-1 items-center justify-center bg-brand-deep">
            <AppIcon name="clips" size={64} color="#1f352a" filled />
          </View>
        )}
      </View>

      {/* Top row */}
      <View className="flex-row items-center justify-between px-4" style={{ paddingTop: insets.top + 8 }}>
        <View className="bg-black/40 px-4 py-1.5 rounded-full">
          <Text className="text-white font-semibold">Clips</Text>
        </View>
        <Pressable
          className="flex-row items-center gap-2 bg-black/40 px-3 py-1.5 rounded-full"
          onPress={() => setMuted((m) => !m)}
        >
          <AppIcon name="mute" size={16} color="#fff" />
          <Text className="text-white text-sm">{muted ? "Tap for sound" : "Sound on"}</Text>
        </Pressable>
      </View>

      {/* Right action rail */}
      <View className="absolute right-3" style={{ bottom: insets.bottom + 110 }}>
        <ActionRail
          actions={[
            { key: "give", icon: "give", label: "Give", gold: true, onPress: () => router.push(`/give/${item.id}`) },
            { key: "like", icon: "heart", count: item.prayerCount },
            { key: "comment", icon: "comment", count: item.commentCount, onPress: () => router.push(`/comments/${item.id}`) },
            { key: "share", icon: "share", label: "Share" },
            { key: "save", icon: "bookmark", label: "Save" },
          ]}
        />
      </View>

      {/* Author + caption */}
      <View className="absolute left-4 right-20" style={{ bottom: insets.bottom + 110 }}>
        <View className="flex-row items-center gap-3">
          <Pressable className="flex-row items-center gap-3" onPress={() => router.push(`/u/${item.author.id}`)}>
            <Avatar author={item.author} size={40} ring="none" />
            <Text className="text-white font-semibold">{item.author.handle}</Text>
          </Pressable>
          <Pressable
            className="rounded-full px-3.5 py-1 border"
            style={{ borderColor: following ? "rgba(255,255,255,0.4)" : colors.brand.bright, backgroundColor: following ? "transparent" : colors.brand.bright }}
            onPress={toggle}
          >
            <Text className="text-xs font-bold" style={{ color: following ? "#fff" : colors.brand.deep }}>
              {following ? "Following" : "Follow"}
            </Text>
          </Pressable>
        </View>
        {item.caption ? (
          <Text className="text-white mt-2" numberOfLines={2}>
            {item.caption}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export default function Clips() {
  const { clips, loading } = useClips();
  const { height } = useWindowDimensions();
  const [activeId, setActiveId] = useState<string | null>(null);

  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems.length > 0) setActiveId(viewableItems[0].item.id);
  }).current;

  const render = useCallback(
    ({ item }: { item: PostItem }) => (
      <Clip item={item} active={item.id === activeId} height={height} />
    ),
    [activeId, height]
  );

  if (!loading && clips.length === 0) {
    return (
      <View className="flex-1 bg-black items-center justify-center px-8 gap-3">
        <AppIcon name="clips" size={48} color="#1f352a" filled />
        <Text className="text-white font-semibold text-lg">No clips yet</Text>
        <Text className="text-text-muted text-center">Short videos from ministries and givers will show here.</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-black">
      <FlatList
        data={clips}
        keyExtractor={(c) => c.id}
        renderItem={render}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={height}
        decelerationRate="fast"
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
      />
    </View>
  );
}
