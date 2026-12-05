import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VideoPlayer } from "@/components/VideoPlayer";
import { colors } from "@/theme/colors";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { relativeTime } from "@/lib/format";
import type { PostItem, Author } from "@/features/feed/types";

const FRAME_MS = 5000;

export default function StoryViewer() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const authorUid = uid ?? "";
  const insets = useSafeAreaInsets();
  const [frames, setFrames] = useState<PostItem[]>([]);
  const [author, setAuthor] = useState<Author | null>(null);
  const [i, setI] = useState(0);
  const [loading, setLoading] = useState(env.hasBackend);
  const [progress, setProgress] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!env.hasBackend) {
      setLoading(false);
      return;
    }
    let active = true;
    api
      .get<PostItem[]>(`/users/${authorUid}/posts`)
      .then((posts) => {
        if (!active) return;
        const withMedia = posts.filter((p) => p.imageUrl || p.thumbnailUrl || p.videoUrl);
        setFrames(withMedia);
        setAuthor(withMedia[0]?.author ?? posts[0]?.author ?? null);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [authorUid]);

  // Auto-advance with a progress bar.
  useEffect(() => {
    if (frames.length === 0) return;
    setProgress(0);
    const start = Date.now();
    timer.current && clearInterval(timer.current);
    timer.current = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / FRAME_MS);
      setProgress(p);
      if (p >= 1) next();
    }, 50);
    return () => {
      timer.current && clearInterval(timer.current);
    };
  }, [i, frames.length]);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));
  const next = () => {
    if (i < frames.length - 1) setI((v) => v + 1);
    else close();
  };
  const prev = () => setI((v) => Math.max(0, v - 1));

  if (loading) {
    return (
      <View className="flex-1 bg-black items-center justify-center">
        <ActivityIndicator color={colors.brand.bright} />
      </View>
    );
  }

  if (frames.length === 0) {
    return (
      <View className="flex-1 bg-black items-center justify-center px-8 gap-3" style={{ paddingTop: insets.top }}>
        <AppIcon name="image" size={40} color="#333" />
        <Text className="text-white/70">No story to show.</Text>
        <Pressable className="mt-2 px-6 py-2.5 rounded-full border border-white/20" onPress={close}>
          <Text className="text-white font-semibold">Close</Text>
        </Pressable>
      </View>
    );
  }

  const frame = frames[i];
  const media = frame.videoUrl ?? frame.imageUrl ?? frame.thumbnailUrl;
  const isVideo = !!frame.videoUrl;

  return (
    <View className="flex-1 bg-black">
      {/* Media */}
      <View className="absolute inset-0">
        {isVideo ? (
          <VideoPlayer url={frame.videoUrl!} poster={frame.thumbnailUrl} muted={false} style={{ flex: 1 }} />
        ) : media ? (
          <Image source={{ uri: media }} style={{ flex: 1 }} contentFit="contain" />
        ) : null}
      </View>

      {/* Tap zones: left = prev, right = next */}
      <View className="absolute inset-0 flex-row">
        <Pressable className="w-1/3 h-full" onPress={prev} />
        <Pressable className="flex-1 h-full" onPress={next} />
      </View>

      {/* Progress bars */}
      <View className="flex-row gap-1 px-3" style={{ paddingTop: insets.top + 8 }}>
        {frames.map((_, idx) => (
          <View key={idx} className="flex-1 h-0.5 rounded-full overflow-hidden bg-white/30">
            <View
              className="h-full bg-white"
              style={{ width: idx < i ? "100%" : idx === i ? `${Math.round(progress * 100)}%` : "0%" }}
            />
          </View>
        ))}
      </View>

      {/* Author + close */}
      <View className="flex-row items-center gap-3 px-4 mt-3">
        {author ? (
          <Pressable className="flex-row items-center gap-2 flex-1" onPress={() => { close(); router.push(`/u/${author.id}`); }}>
            <Avatar author={author} size={34} ring="none" />
            <Text className="text-white font-semibold" numberOfLines={1}>{author.name}</Text>
            <Text className="text-white/60 text-xs">{relativeTime(frame.createdAt)}</Text>
          </Pressable>
        ) : <View className="flex-1" />}
        <Pressable hitSlop={8} onPress={close}>
          <AppIcon name="close" size={24} color="#fff" />
        </Pressable>
      </View>

      {/* Caption */}
      {frame.caption ? (
        <View className="absolute left-0 right-0 px-4" style={{ bottom: insets.bottom + 24 }}>
          <Text className="text-white text-[15px] leading-5" numberOfLines={3}>{frame.caption}</Text>
        </View>
      ) : null}
    </View>
  );
}
