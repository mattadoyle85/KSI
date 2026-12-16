import { useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { Image } from "expo-image";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withSpring, withTiming, withDelay } from "react-native-reanimated";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { ShareButton } from "@/components/ShareButton";
import { PostMenuSheet } from "@/components/PostMenuSheet";
import { VideoPlayer } from "@/components/VideoPlayer";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { relativeTime, compact, money, colorFromId } from "@/lib/format";
import { Alert } from "@/lib/alert";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";
import { confirmReport } from "@/features/social/report";
import { HeartButton } from "./HeartButton";
import { SaveButton } from "./SaveButton";
import { useGiveSwoop } from "@/features/give/GiveTransition";
import type { FeedItem } from "./types";

const VERIFIED_BLUE = colors.verified;

/**
 * The media block (contained portrait, rounded) with sound toggle + overlays.
 * On posts, double-tapping the media likes it (Instagram-style — always likes,
 * never unlikes) and plays a heart burst. onDoubleLike is omitted for kinds
 * where a single tap navigates (live/campaign).
 */
function Media({ item, onDoubleLike }: { item: FeedItem; onDoubleLike?: () => void }) {
  const [muted, setMuted] = useState(true);
  const videoUrl = item.kind === "post" ? item.videoUrl : undefined;
  const uri = item.kind === "post" ? item.imageUrl : item.kind === "live" ? item.thumbnailUrl : undefined;
  // Multiple images → a swipeable carousel (not for video posts).
  const images = item.kind === "post" && !videoUrl && item.images && item.images.length > 1 ? item.images : null;
  const [cw, setCw] = useState(0);
  const [page, setPage] = useState(0);
  const isVideoish = item.kind === "live" || !!videoUrl;
  const onPress = item.kind === "live" ? () => router.push(`/live/${item.streamId}`) : item.kind === "campaign" ? () => router.push(`/campaign/${item.campaignId}`) : undefined;

  // Heart burst overlay (double-tap feedback).
  const lastTap = useRef(0);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);
  const burstStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));
  const playBurst = () => {
    scale.value = 0;
    opacity.value = 1;
    scale.value = withSequence(withSpring(1, { damping: 11, stiffness: 190 }), withDelay(320, withTiming(1.22, { duration: 160 })));
    opacity.value = withDelay(360, withTiming(0, { duration: 220 }));
  };
  const fireDouble = () => {
    onDoubleLike?.();
    playBurst();
  };

  const inner = (
    <>
      {videoUrl ? (
        <VideoPlayer url={videoUrl} poster={uri} muted={muted} style={{ width: "100%", height: "100%" }} />
      ) : images ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={StyleSheet.absoluteFill}
          scrollEventThrottle={16}
          onScroll={(e) => {
            if (cw > 0) setPage(Math.round(e.nativeEvent.contentOffset.x / cw));
          }}
        >
          {images.map((u, i) => (
            <Image key={i} source={{ uri: u }} style={{ width: cw || 1, height: "100%" }} contentFit="cover" />
          ))}
        </ScrollView>
      ) : uri ? (
        <Image source={{ uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
      ) : (
        <View className="flex-1 items-center justify-center" style={{ backgroundColor: colorFromId(item.id) + "22" }}>
          <AppIcon name={item.kind === "live" ? "live" : item.kind === "campaign" ? "give" : "comment"} size={56} color={colorFromId(item.id)} />
        </View>
      )}

      {images ? (
        <>
          <View style={{ position: "absolute", top: 12, right: 12, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{page + 1}/{images.length}</Text>
          </View>
          <View pointerEvents="none" style={{ position: "absolute", bottom: 10, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 5 }}>
            {images.map((_, i) => (
              <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i === page ? "#fff" : "rgba(255,255,255,0.5)" }} />
            ))}
          </View>
        </>
      ) : null}

      {item.kind === "live" ? (
        <View className="absolute top-3 left-3 flex-row items-center bg-danger px-2 py-1 rounded-full gap-1.5">
          <View className="w-1.5 h-1.5 rounded-full bg-white" />
          <Text className="text-white text-[11px] font-bold">LIVE</Text>
        </View>
      ) : null}

      {item.kind === "campaign" ? (
        <View className="absolute bottom-0 left-0 right-0 p-3 bg-black/40">
          <Text className="text-white font-semibold" numberOfLines={1}>{item.title}</Text>
          <View className="h-1.5 rounded-full bg-white/25 overflow-hidden mt-1.5">
            <View className="h-full bg-gold" style={{ width: `${Math.min(100, Math.round((item.raised / item.goal) * 100))}%` }} />
          </View>
        </View>
      ) : null}

      {onDoubleLike ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.burst, burstStyle]}>
          <AppIcon name="heart" size={94} color="#fff" filled />
        </Animated.View>
      ) : null}
    </>
  );

  const muteBtn = isVideoish ? (
    <Pressable
      className="absolute bottom-3 right-3 bg-black/45 rounded-full w-9 h-9 items-center justify-center"
      onPress={() => setMuted((m) => !m)}
      accessibilityRole="button"
      accessibilityLabel={muted ? "Unmute" : "Mute"}
    >
      <AppIcon name="mute" size={18} color="#fff" filled />
    </Pressable>
  ) : null;

  // Posts: double-tap to like, detected by timing two quick taps. A plain
  // Pressable (unlike a GestureDetector) lets a drag become a feed scroll, so
  // touching the picture never blocks scrolling. Non-post media keeps its
  // single-tap navigation.
  const handleTap = () => {
    if (!onDoubleLike) return;
    const now = Date.now();
    if (now - lastTap.current < 280) {
      lastTap.current = 0;
      fireDouble();
    } else {
      lastTap.current = now;
    }
  };

  return (
    <Pressable
      className="overflow-hidden bg-brand-deep"
      style={{ aspectRatio: 4 / 5 }}
      onLayout={(e) => setCw(e.nativeEvent.layout.width)}
      onPress={onDoubleLike ? handleTap : onPress}
    >
      {inner}
      {muteBtn}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  burst: {
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 3 },
  },
});

function Action({ icon, count, active, activeColor, onPress }: { icon: IconName; count?: number; active?: boolean; activeColor?: string; onPress?: () => void }) {
  const tc = useThemeColors();
  return (
    <Pressable
      className="flex-row items-center gap-1.5"
      hitSlop={6}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${icon}${count != null ? `, ${count}` : ""}`}
      accessibilityState={{ selected: !!active }}
    >
      <AppIcon name={icon} size={26} color={active ? activeColor ?? colors.danger : tc.foreground} filled={active} />
      {count != null ? <Text className="text-sm text-foreground">{compact(count)}</Text> : null}
    </Pressable>
  );
}

export function PostCard({ item }: { item: FeedItem }) {
  const tc = useThemeColors();
  const give = useGiveSwoop();
  const a = item.author;
  const { user } = useAuth();
  const [liked, setLiked] = useState(!!item.prayed);
  const [likeCount, setLikeCount] = useState(item.prayerCount);
  const [saved, setSaved] = useState(!!item.saved);
  const [deleted, setDeleted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [capExpanded, setCapExpanded] = useState(false);
  const campaignId = item.kind === "campaign" ? item.campaignId : undefined;
  const isOwn = item.kind === "post" && !!user && item.author.id === user.id;

  const toggleLike = async () => {
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => Math.max(0, c + (next ? 1 : -1))); // optimistic
    if (!env.hasBackend || item.kind !== "post") return;
    try {
      const r = await api.post<{ liked: boolean; likeCount: number }>(`/posts/${item.id}/like`);
      setLiked(r.liked);
      setLikeCount(r.likeCount);
    } catch {
      setLiked(!next);
      setLikeCount((c) => Math.max(0, c + (next ? -1 : 1)));
    }
  };

  // Double-tap on the media always likes (never unlikes), Instagram-style.
  const likeOnDoubleTap = () => {
    if (!liked) toggleLike();
  };

  const toggleSave = async () => {
    const next = !saved;
    setSaved(next);
    if (!env.hasBackend || item.kind !== "post") return;
    try {
      const r = await api.post<{ saved: boolean }>(`/posts/${item.id}/save`);
      setSaved(r.saved);
    } catch {
      setSaved(!next);
    }
  };

  const shareLink = Linking.createURL(`p/${item.id}`);
  const shareTitle = item.caption ? `${a.name}: ${item.caption}` : `${a.name} on Kingdom Seed`;
  const onShared = () => {
    if (env.hasBackend && item.kind === "post") api.post(`/posts/${item.id}/share`).catch(() => {});
  };

  const onDelete = () => {
    Alert.alert("Delete post?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setDeleted(true);
          try {
            if (env.hasBackend) await api.del(`/posts/${item.id}`);
          } catch {
            setDeleted(false);
            Alert.alert("Couldn't delete", "Please try again.");
          }
        },
      },
    ]);
  };

  const onReport = () => {
    const kind = item.kind === "campaign" ? "campaign" : "post";
    confirmReport(kind, item.id, item.kind === "campaign" ? "this campaign" : "this post");
  };

  const onBlock = () => {
    Alert.alert(`Block ${a.name}?`, `You won't see or message each other anywhere in the app. They won't be told.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Block",
        style: "destructive",
        onPress: async () => {
          setDeleted(true); // hide their post from the feed straight away
          try {
            if (env.hasBackend && item.kind === "post") await api.post(`/users/${a.id}/block`);
          } catch {
            setDeleted(false);
            Alert.alert(`Couldn't block ${a.name}`, "They are not blocked. Please try again.");
          }
        },
      },
    ]);
  };

  if (deleted) return null;

  return (
    <View className="pb-2 pt-3">
      {/* Header */}
      <View className="flex-row items-center px-4 gap-3 pb-3">
        <Pressable onPress={() => router.push(`/u/${a.id}`)} accessibilityRole="button" accessibilityLabel={`${a.name}, profile`}>
          <Avatar author={a} size={40} ring={a.isLive ? "live" : "none"} />
        </Pressable>
        <Pressable className="flex-1" onPress={() => router.push(`/u/${a.id}`)}>
          <View className="flex-row items-center gap-1">
            <Text className="font-semibold text-foreground">{a.name}</Text>
            {a.verified ? <AppIcon name="verified" size={14} color={VERIFIED_BLUE} filled /> : null}
          </View>
          <Text className="text-xs text-muted">{relativeTime(item.createdAt)}</Text>
        </Pressable>
        <Pressable hitSlop={8} onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel="More options">
          <AppIcon name="more" size={22} color={tc.foreground} />
        </Pressable>
      </View>

      <Media item={item} onDoubleLike={item.kind === "post" ? likeOnDoubleTap : undefined} />

      {/* Action row: like / comment / share / save ........ Give */}
      <View className="flex-row items-center px-4 py-3 gap-5">
        <HeartButton liked={liked} count={likeCount} onPress={toggleLike} />
        <Action icon="comment" onPress={() => router.push(`/comments/${item.id}`)} />
        <ShareButton link={shareLink} title={shareTitle} onShared={onShared} size={22} />
        <SaveButton saved={saved} onPress={toggleSave} />
        <View className="flex-1" />
        {campaignId || env.sampleContent ? <Pressable
          className="flex-row items-center gap-1.5 bg-gold rounded-full pl-3 pr-4 py-2"
          onPress={(e) => give(`/give/${campaignId ?? item.id}`, e.nativeEvent.pageX, e.nativeEvent.pageY)}
        >
          <AppIcon name="heart" size={16} color="#0a1410" filled />
          <Text className="text-brand-deep font-bold">Give</Text>
        </Pressable> : null}
      </View>

      {/* Caption + comments preview */}
      <View className="px-4 gap-1">
        {item.kind === "campaign" ? (
          <Text className="text-[15px]">
            <Text className="font-semibold text-money">{money(item.raised, item.currency)} raised</Text>
            <Text className="text-muted"> of {money(item.goal, item.currency)}</Text>
          </Text>
        ) : null}
        {item.caption ? (
          <View>
            <Text numberOfLines={capExpanded ? undefined : 2} className="text-[15px] leading-5 text-foreground">
              <Text className="font-semibold">{a.name} </Text>
              {item.caption}
            </Text>
            {!capExpanded && (item.caption.length > 120 || item.caption.includes("\n")) ? (
              <Pressable hitSlop={4} onPress={() => setCapExpanded(true)}>
                <Text className="text-sm text-muted">more</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {item.commentCount > 0 ? (
          <Pressable onPress={() => router.push(`/comments/${item.id}`)}>
            <Text className="text-sm text-muted mt-0.5">
              View all {compact(item.commentCount)} comments
            </Text>
          </Pressable>
        ) : null}
      </View>

      <PostMenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        link={shareLink}
        isOwn={isOwn}
        authorName={a.name}
        onReport={onReport}
        onBlock={onBlock}
        onDelete={onDelete}
      />
    </View>
  );
}
