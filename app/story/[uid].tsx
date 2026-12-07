import { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VideoPlayer } from "@/components/VideoPlayer";
import { StoryBg } from "@/features/stories/StoryBg";
import { useMyStory, markStorySeen } from "@/features/stories/draft";
import { colors } from "@/theme/colors";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";
import { relativeTime } from "@/lib/format";
import type { PostItem, Author } from "@/features/feed/types";

const FRAME_MS = 5000;

/** Unified shape the viewer renders, from either my local story or the API. */
type RenderFrame = {
  kind: "image" | "video" | "text";
  uri?: string;
  bg?: [string, string];
  text?: string;
  textColor?: string;
  createdAt: string;
};

export default function StoryViewer() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const authorUid = uid ?? "";
  const isMe = authorUid === "me";
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const mine = useMyStory();

  const [fetched, setFetched] = useState<PostItem[]>([]);
  const [fetchedAuthor, setFetchedAuthor] = useState<Author | null>(null);
  const [i, setI] = useState(0);
  const [loading, setLoading] = useState(!isMe && env.hasBackend);
  const [progress, setProgress] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isMe || !env.hasBackend) {
      setLoading(false);
      return;
    }
    let active = true;
    api
      .get<PostItem[]>(`/users/${authorUid}/posts`)
      .then((posts) => {
        if (!active) return;
        const withMedia = posts.filter((p) => p.imageUrl || p.thumbnailUrl || p.videoUrl);
        setFetched(withMedia);
        setFetchedAuthor(withMedia[0]?.author ?? posts[0]?.author ?? null);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [authorUid, isMe]);

  const frames: RenderFrame[] = useMemo(() => {
    if (isMe) return mine.frames.map((f) => ({ kind: f.kind, uri: f.uri, bg: f.bg, text: f.text, textColor: f.textColor, createdAt: f.createdAt }));
    return fetched.map((p) => ({
      kind: p.videoUrl ? "video" : "image",
      uri: p.videoUrl ?? p.imageUrl ?? p.thumbnailUrl,
      text: p.caption,
      createdAt: p.createdAt,
    }));
  }, [isMe, mine.frames, fetched]);

  const author: Author | null = isMe ? { id: user?.id ?? "demo", name: user?.name ?? "Your story", handle: "you" } : fetchedAuthor;

  // Opening someone's story marks it seen, so the rail ring greys out.
  useEffect(() => {
    if (!isMe && authorUid) markStorySeen(authorUid);
  }, [isMe, authorUid]);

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
        <Text className="text-white/70">{isMe ? "You haven't added a story yet." : "No story to show."}</Text>
        {isMe ? (
          <Pressable className="mt-2 px-6 py-2.5 rounded-full bg-white" onPress={() => router.replace("/create/story")}>
            <Text className="font-semibold" style={{ color: colors.brand.deep }}>Create a story</Text>
          </Pressable>
        ) : (
          <Pressable className="mt-2 px-6 py-2.5 rounded-full border border-white/20" onPress={close}>
            <Text className="text-white font-semibold">Close</Text>
          </Pressable>
        )}
      </View>
    );
  }

  const frame = frames[Math.min(i, frames.length - 1)];

  return (
    <View className="flex-1 bg-black">
      {/* Media / text background */}
      <View className="absolute inset-0">
        {frame.kind === "video" && frame.uri ? (
          <VideoPlayer url={frame.uri} muted={false} style={{ flex: 1 }} />
        ) : frame.kind === "image" && frame.uri ? (
          <Image source={{ uri: frame.uri }} style={{ flex: 1 }} contentFit="contain" />
        ) : frame.kind === "text" ? (
          <>
            <StoryBg colors={frame.bg ?? ["#1f6f54", "#0a1410"]} />
            <View className="flex-1 items-center justify-center px-8">
              <Text style={{ color: frame.textColor ?? "#fff", fontSize: 30, lineHeight: 38, fontWeight: "800", textAlign: "center", textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 10 }}>
                {frame.text}
              </Text>
            </View>
          </>
        ) : null}
      </View>

      {/* Caption overlay for media stories */}
      {frame.kind !== "text" && frame.text ? (
        <View className="absolute left-0 right-0 px-4" style={{ bottom: insets.bottom + 24 }}>
          <Text className="text-white text-[15px] leading-5" numberOfLines={3}>{frame.text}</Text>
        </View>
      ) : null}

      {/* Tap zones: left = prev, right = next */}
      <View className="absolute inset-0 flex-row">
        <Pressable className="w-1/3 h-full" onPress={prev} />
        <Pressable className="flex-1 h-full" onPress={next} />
      </View>

      {/* Progress bars */}
      <View className="flex-row gap-1 px-3" style={{ paddingTop: insets.top + 8 }}>
        {frames.map((_, idx) => (
          <View key={idx} className="flex-1 h-0.5 rounded-full overflow-hidden bg-white/30">
            <View className="h-full bg-white" style={{ width: idx < i ? "100%" : idx === i ? `${Math.round(progress * 100)}%` : "0%" }} />
          </View>
        ))}
      </View>

      {/* Author + close */}
      <View className="flex-row items-center gap-3 px-4 mt-3">
        {author ? (
          <Pressable className="flex-row items-center gap-2 flex-1" onPress={() => { close(); if (!isMe) router.push(`/u/${author.id}`); }}>
            <Avatar author={author} size={34} ring="none" />
            <Text className="text-white font-semibold" numberOfLines={1}>{isMe ? "Your story" : author.name}</Text>
            <Text className="text-white/60 text-xs">{relativeTime(frame.createdAt)}</Text>
          </Pressable>
        ) : <View className="flex-1" />}
        <Pressable hitSlop={8} onPress={close}>
          <AppIcon name="close" size={24} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}
