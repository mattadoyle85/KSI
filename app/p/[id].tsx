import { useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { PostCard } from "@/features/feed/PostCard";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import type { FeedItem } from "@/features/feed/types";

export default function Post() {
  const tc = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const postId = id ?? "";
  const insets = useSafeAreaInsets();
  const [item, setItem] = useState<FeedItem | null>(null);
  const [loading, setLoading] = useState(env.hasBackend);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!env.hasBackend) {
      setLoading(false);
      return;
    }
    let active = true;
    api
      .get<FeedItem>(`/posts/${postId}`)
      .then((p) => {
        if (active) setItem(p);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [postId]);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12 gap-2 border-b border-border">
        <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}>
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-xl text-foreground">Post</Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand.bright} />
        </View>
      ) : item ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
          <PostCard item={item} />
        </ScrollView>
      ) : (
        <View className="flex-1 items-center justify-center px-8 gap-2">
          <AppIcon name="comment" size={40} color={tc.muted} />
          <Text className="text-muted">{notFound ? "This post isn't available." : "Post"}</Text>
        </View>
      )}
    </View>
  );
}
