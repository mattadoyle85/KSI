import { useRef, useState, useCallback } from "react";
import { View, Text, Pressable, FlatList, useWindowDimensions, type ViewToken } from "react-native";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { ActionRail } from "@/components/ActionRail";
import { Avatar } from "@/components/Avatar";
import { VideoPlayer } from "@/components/VideoPlayer";
import { ShareButton } from "@/components/ShareButton";
import { HeartButton } from "@/features/feed/HeartButton";
import { SaveButton } from "@/features/feed/SaveButton";
import { useGiveSwoop } from "@/features/give/GiveTransition";
import { useClips } from "@/features/feed/useClips";
import { useFollow } from "@/features/social/useFollow";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { colors } from "@/theme/colors";
import type { PostItem } from "@/features/feed/types";
import { compact } from "@/lib/format";

function Clip({ item, active, height }: { item: PostItem; active: boolean; height: number }) {
  const insets = useSafeAreaInsets();
  const [muted, setMuted] = useState(true);
  const { following, toggle } = useFollow(item.author.id);
  const give = useGiveSwoop();
  const [liked, setLiked] = useState(!!item.prayed);
  const [likeCount, setLikeCount] = useState(item.prayerCount);
  const [saved, setSaved] = useState(!!item.saved);

  const toggleLike = async () => {
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => Math.max(0, c + (next ? 1 : -1))); // optimistic
    if (!env.hasBackend) return;
    try {
      const r = await api.post<{ liked: boolean; likeCount: number }>(`/posts/${item.id}/like`);
      setLiked(r.liked);
      setLikeCount(r.likeCount);
    } catch {
      setLiked(!next);
      setLikeCount((c) => Math.max(0, c + (next ? -1 : 1)));
    }
  };

  const toggleSave = async () => {
    const next = !saved;
    setSaved(next);
    if (!env.hasBackend) return;
    try {
      const r = await api.post<{ saved: boolean }>(`/posts/${item.id}/save`);
      setSaved(r.saved);
    } catch {
      setSaved(!next);
    }
  };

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
            { key: "give", icon: "give", label: "Give", gold: true, onPress: (e) => give(`/give/${item.id}`, e.nativeEvent.pageX, e.nativeEvent.pageY) },
            { key: "like", node: <HeartButton liked={liked} count={likeCount} onPress={toggleLike} size={30} vertical color="#ffffff" /> },
            { key: "comment", icon: "comment", count: item.commentCount, onPress: () => router.push(`/comments/${item.id}`) },
            {
              key: "share",
              node: (
                <ShareButton
                  link={Linking.createURL(`clip/${item.id}`)}
                  title={`${item.author.handle} on Kingdom Seed`}
                  color="#ffffff"
                  size={30}
                  label
                />
              ),
            },
            { key: "save", node: <SaveButton saved={saved} onPress={toggleSave} size={30} color="#ffffff" label /> },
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
        <Text className="text-muted text-center">Short videos from ministries and givers will show here.</Text>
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
