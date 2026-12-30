import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Alert, StyleSheet, ScrollView } from "react-native";
import { Image } from "expo-image";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withSpring, withTiming, withDelay } from "react-native-reanimated";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { GlassOverlayButton } from "@/components/GlassOverlayButton";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { FeedShareButton } from "./FeedShareButton";
import { PostMenuSheet } from "@/components/PostMenuSheet";
import { VideoPlayer } from "@/components/VideoPlayer";
import { ActionRail, type RailAction } from "@/components/ActionRail";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { relativeTime, compact, money, colorFromId } from "@/lib/format";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";
import { confirmReport } from "@/features/social/report";
import { useFollow } from "@/features/social/useFollow";
import { useReshare } from "@/features/social/useReshare";
import { HeartButton } from "./HeartButton";
import { SaveButton } from "./SaveButton";
import { AddToCollectionSheet } from "@/features/collections/AddToCollectionSheet";
import { useCollectionsState, postCollectionCount } from "@/features/collections/store";
import { showSaveToast } from "@/features/collections/saveToast";
import { ReshareBubbles } from "./ReshareBubbles";
import { useGiveSwoop } from "@/features/give/GiveTransition";
import type { Author, FeedItem } from "./types";

/**
 * Pick the card layout from the media's aspect ratio (width / height):
 * portrait / tall (incl. Reels-style video) → actions stack down the right side;
 * square or landscape → actions sit along the bottom. Ratio ≤ this is "tall".
 */
const TALL_MAX_RATIO = 0.85;
// Keep the displayed media within Instagram's bounds (4:5 portrait … 1.91:1 landscape).
const MIN_RATIO = 4 / 5;
const MAX_RATIO = 1.91;


/**
 * The media block (contained portrait, rounded) with sound toggle + overlays.
 * On posts, double-tapping the media likes it (Instagram-style — always likes,
 * never unlikes) and plays a heart burst. onDoubleLike is omitted for kinds
 * where a single tap navigates (live/campaign).
 */
function Media({ item, onDoubleLike, onRatio }: { item: FeedItem; onDoubleLike?: () => void; onRatio?: (ratio: number) => void }) {
  const [muted, setMuted] = useState(true);
  const videoUrl = item.kind === "post" ? item.videoUrl : undefined;
  const uri = item.kind === "post" ? item.imageUrl : item.kind === "live" ? item.thumbnailUrl : undefined;
  // Multiple images → a swipeable carousel (not for video posts).
  const images = item.kind === "post" && !videoUrl && item.images && item.images.length > 1 ? item.images : null;
  const [cw, setCw] = useState(0);
  const [page, setPage] = useState(0);
  const isVideoish = item.kind === "live" || !!videoUrl;
  const onPress = item.kind === "live" ? () => router.push(`/live/${item.streamId}`) : item.kind === "campaign" ? () => router.push(`/campaign/${item.campaignId}`) : undefined;
  // Per-post dominant colour shown behind media WHILE IT LOADS, so a loading
  // photo shows a calm on-brand tint instead of the card's near-black bg. The
  // image fades in over it (transition), matching the no-media fallback hue.
  const mediaTint = colorFromId(item.id);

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
        <VideoPlayer url={videoUrl} poster={(item.kind === "post" ? item.thumbnailUrl : undefined) ?? uri} muted={muted} tapTogglesPlayback onTap={onDoubleLike ? () => handleTap() : undefined} style={{ width: "100%", height: "100%", backgroundColor: mediaTint }} />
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
            <Image
              key={i}
              source={{ uri: u }}
              style={{ width: cw || 1, height: "100%", backgroundColor: mediaTint }}
              contentFit="cover"
              transition={250}
              onLoad={i === 0 ? (e) => e.source.height && onRatio?.(e.source.width / e.source.height) : undefined}
            />
          ))}
        </ScrollView>
      ) : uri ? (
        <Image
          source={{ uri }}
          style={{ width: "100%", height: "100%", backgroundColor: mediaTint }}
          contentFit="cover"
          transition={250}
          onLoad={(e) => e.source.height && onRatio?.(e.source.width / e.source.height)}
        />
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

  // Mute sits top-right of the media, clear of the bottom-right Reels action
  // rail (the LIVE badge is top-left) — Instagram/Reels convention.
  const muteBtn = isVideoish ? (
    <GlassOverlayButton
      size={36}
      onPress={() => setMuted((m) => !m)}
      accessibilityLabel={muted ? "Unmute" : "Mute"}
      style={{ position: "absolute", top: 12, right: 12 }}
    >
      <AppIcon name="mute" size={18} color="#fff" filled />
    </GlassOverlayButton>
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
      style={{ flex: 1 }}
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

/**
 * One-tap repost / un-repost toggle. On/off only (no count) — the active
 * (reshared) state tints the repeat icon elio orange (outline only — no fill),
 * only changing its stroke color. Inactive uses the caller's icon color (white over
 * video media, foreground in the bottom row). Mirrors the Follow pill: its
 * own optimistic state lives in the useReshare hook.
 */
function RepostAction({ postId, reshared: initial, size = 26, color }: { postId: string; reshared?: boolean; size?: number; color: string }) {
  const { reshared, toggle } = useReshare(postId, !!initial);
  return (
    <Pressable
      hitSlop={6}
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={reshared ? "Remove repost" : "Repost"}
      accessibilityState={{ selected: reshared }}
    >
      <AppIcon name="repeat" size={size} color={reshared ? colors.brand.bright : color} filled={false} />
    </Pressable>
  );
}

/** A compact "Follow" pill for a post header; vanishes once the viewer follows. */
function FollowPill({ author }: { author: Author }) {
  const { following, toggle } = useFollow(author.id, author.isFollowing ?? false);
  if (following) return null;
  return (
    <Pressable
      hitSlop={6}
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={`Follow ${author.name}`}
      style={{ borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: colors.brand.bright }}
    >
      <Text style={{ color: colors.brand.deep, fontWeight: "800", fontSize: 13 }}>Follow</Text>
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
  const [saveSheet, setSaveSheet] = useState(false);
  const [capExpanded, setCapExpanded] = useState(false);
  const campaignId = item.kind === "campaign" ? item.campaignId : undefined;
  const isOwn = item.kind === "post" && !!user && item.author.id === user.id;

  const likers = item.likedBy ?? [];
  // A post that's raising for a campaign/org shows the donation action; campaign
  // cards always do. Demo content shows it so the give flow is reachable offline.
  const postCampaignId = item.kind === "post" ? item.campaignId : undefined;
  // A post also shows Give when its AUTHOR is connected to a charity (owner/admin/
  // supporter) — that points Give at the author's charity's main campaign.
  const authorGiveCampaignId = item.author.giveCampaignId;
  const showGive = !!campaignId || !!postCampaignId || !!authorGiveCampaignId || env.sampleContent;
  const giveTarget = campaignId ?? postCampaignId ?? authorGiveCampaignId ?? item.id;

  // --- Media-type-aware layout -----------------------------------------------
  // Only VIDEOS overlay a Reels-style action rail on the media. IMAGES (any
  // aspect ratio), campaigns and live keep their actions BELOW the media in a
  // bottom row — so the picture is never covered by the like/comment/share rail.
  const isPost = item.kind === "post";
  const hasVideo = isPost && !!item.videoUrl;
  const providedRatio = isPost && item.mediaWidth && item.mediaHeight ? item.mediaWidth / item.mediaHeight : undefined;
  const [ratio, setRatio] = useState<number | undefined>(providedRatio);
  const videoish = hasVideo || (isPost && item.mediaType === "video");
  const effectiveRatio = ratio ?? (videoish ? MIN_RATIO : 1);
  // Videos overlay the action rail; everything else uses the bottom row.
  const overlayActions = isPost && videoish;
  const displayRatio = isPost ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, effectiveRatio)) : MIN_RATIO;

  // Opening comments pushes a full-screen view where the media shrinks to a top
  // thumbnail as you drag up (see CommentsExperience) — the old inline push-up.
  const openComments = () => router.push(`/comments/${item.id}`);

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

  // The bookmark fills when the post is saved or in any collection. Tapping it
  // one-tap-saves (Instagram-style) and raises a "Saved · Add to collection"
  // toast; the toast's action opens the collection sheet.
  const collections = useCollectionsState();
  const showSaved = saved || postCollectionCount(collections, item.id) > 0;
  const onSaveTap = () => {
    const willSave = !saved;
    toggleSave();
    showSaveToast({ saved: willSave, onAddToCollection: () => setSaveSheet(true) });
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
    Alert.alert(`Block ${a.name}?`, `They won't be able to find your profile or posts, and you won't see theirs. They won't be told.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Block",
        style: "destructive",
        onPress: () => {
          setDeleted(true); // hide their post from the feed straight away
          if (env.hasBackend && item.kind === "post") api.post(`/users/${a.id}/block`).catch(() => {});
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
            {a.verified ? <VerifiedBadge size={14} /> : null}
          </View>
          <Text className="text-xs text-muted">{relativeTime(item.createdAt)}</Text>
        </Pressable>
        {/* Follow affordance — shown next to the name for any poster the viewer
            isn't already following (hidden once following / on your own posts). */}
        {user && user.id !== "guest" && a.id !== user.id ? <FollowPill author={a} /> : null}
        <Pressable hitSlop={8} onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel="More options">
          <AppIcon name="more" size={22} color={tc.foreground} />
        </Pressable>
      </View>

      {/* Media block (contained portrait, rounded). Tapping the comment control
          opens the full-screen comments view. */}
      <View className="w-full overflow-hidden bg-brand-deep" style={{ aspectRatio: displayRatio }}>
        <Media
          item={item}
          onDoubleLike={item.kind === "post" ? likeOnDoubleTap : undefined}
          onRatio={item.kind === "post" && providedRatio == null ? setRatio : undefined}
        />

        {/* Video → Reels-style vertical action rail over the media (images use
            the bottom row so the picture is never covered). */}
        {overlayActions ? (
          <View pointerEvents="box-none" style={{ position: "absolute", right: 10, bottom: 14 }}>
            <ActionRail
              actions={[
                ...(showGive
                  ? ([{ key: "give", icon: "give", label: "Give", gold: true, onPress: (e) => give(`/give/${giveTarget}`, e.nativeEvent.pageX, e.nativeEvent.pageY) }] as RailAction[])
                  : []),
                { key: "like", node: <HeartButton liked={liked} count={likeCount} onPress={toggleLike} vertical color="#fff" /> },
                { key: "comment", icon: "comment", count: item.commentCount, onPress: openComments },
                { key: "repost", node: <RepostAction postId={item.id} reshared={item.reshared} size={28} color="#fff" /> },
                { key: "share", node: <FeedShareButton link={shareLink} title={shareTitle} onShared={onShared} size={28} color="#fff" /> },
                { key: "save", node: <SaveButton saved={showSaved} onPress={onSaveTap} color="#fff" /> },
              ]}
            />
          </View>
        ) : null}
      </View>

      {/* Image / campaign / live → action row BELOW the media. */}
      {!overlayActions ? (
        <View className="flex-row items-center px-4 py-3 gap-5">
          <HeartButton liked={liked} count={likeCount} onPress={toggleLike} />
          <Action icon="comment" onPress={openComments} />
          {isPost ? <RepostAction postId={item.id} reshared={item.reshared} size={26} color={tc.foreground} /> : null}
          <FeedShareButton link={shareLink} title={shareTitle} onShared={onShared} size={22} />
          <View className="flex-1" />
          {showGive ? (
            <Pressable
              className="flex-row items-center gap-1.5 bg-gold rounded-full pl-3 pr-4 py-2"
              accessibilityRole="button"
              accessibilityLabel="Give to this campaign"
              onPress={(e) => give(`/give/${giveTarget}`, e.nativeEvent.pageX, e.nativeEvent.pageY)}
            >
              <AppIcon name="heart" size={16} color="#0a1410" filled />
              <Text className="text-brand-deep font-bold">Give</Text>
            </Pressable>
          ) : null}
          {/* Save sits on the far right, separate from like/comment/share. */}
          <SaveButton saved={showSaved} onPress={onSaveTap} />
        </View>
      ) : (
        <View className="pt-3" />
      )}

      {/* Liked-by cluster + caption + comments preview */}
      <View className="px-4 gap-1.5">
        {likers.length ? <ReshareBubbles people={likers} totalLikes={likeCount} /> : null}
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
          <Pressable onPress={openComments} accessibilityRole="button" accessibilityLabel={`View all ${item.commentCount} comments`}>
            <Text className="text-sm text-muted mt-0.5">View all {compact(item.commentCount)} comments</Text>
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

      <AddToCollectionSheet
        visible={saveSheet}
        onClose={() => setSaveSheet(false)}
        postId={item.id}
        saved={saved}
        onToggleSaved={toggleSave}
      />
    </View>
  );
}
