/**
 * Post + comments interaction — Instagram-style "comments over media".
 *
 * On open the post media rises up and compacts into a small letterboxed
 * thumbnail strip pinned at the TOP of the screen, while the comments list
 * animates up and fills the area below it. End state: compact media strip +
 * grab handle at the top, a scrollable comments list in the middle, and a
 * sticky composer at the bottom (an emoji quick-reaction row directly above an
 * "Add a comment…" input with the viewer's avatar).
 *
 * Tapping the input raises the native keyboard; a KeyboardAvoidingView lifts the
 * composer to sit directly above it (the media stays pinned, the list stays
 * scrollable). A send (↑) button appears once there's text.
 *
 * Dragging the media / strip down (or the back chevron) collapses the sheet and
 * springs the media back to full size as it returns to the feed. The whole
 * screen is theme-aware for dark mode.
 */
import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  useWindowDimensions,
  type PointerEvent as RNPointerEvent,
} from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  Extrapolation,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { GlassOverlayButton } from "@/components/GlassOverlayButton";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { VideoPlayer } from "@/components/VideoPlayer";
import { ShareSheet } from "@/components/ShareSheet";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode, type ThemeColors } from "@/theme/useTheme";
import { relativeTime } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { useComments } from "@/features/comments/useComments";
import { FullScreenMedia } from "./FullScreenMedia";
import type { Comment } from "@/features/comments/sample";
import type { Author, FeedItem } from "./types";

const RED = colors.danger;

/** The emoji quick-reaction row. */
const REACTIONS = ["❤️", "🙌", "🔥", "👏", "😢", "😍", "😮", "😂"];

const COL_MAX = 480; // centre a narrow column on wide (web) screens
const OPEN_SPRING = { damping: 30, stiffness: 280, mass: 0.9 } as const;

/* ------------------------------------------------------------------ comments */

/** Heart + like count stacked on the right of a comment (Instagram-style). */
function LikeColumn({ likes, tc }: { likes?: number; tc: ThemeColors }) {
  const [liked, setLiked] = useState(false);
  const n = (likes ?? 0) + (liked ? 1 : 0);
  return (
    <Pressable hitSlop={6} onPress={() => setLiked((v) => !v)} style={{ alignItems: "center", width: 30, paddingTop: 4 }}>
      <AppIcon name="heart" size={15} color={liked ? RED : tc.muted} filled={liked} />
      {n > 0 ? <Text style={{ color: tc.muted, fontSize: 11, marginTop: 3 }}>{n}</Text> : null}
    </Pressable>
  );
}

function CommentRow({ c, tc, isReply, onReply }: { c: Comment; tc: ThemeColors; isReply?: boolean; onReply: (handle: string) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 11, paddingHorizontal: 16, paddingVertical: 8 }}>
      <Avatar author={c.author} size={isReply ? 28 : 38} ring={isReply ? "none" : "story"} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <Text style={{ color: tc.foreground, fontSize: 13, fontWeight: "600" }}>{c.author.handle}</Text>
          {c.author.verified ? <VerifiedBadge size={12} /> : null}
          <Text style={{ color: tc.muted, fontSize: 12 }}>{c.time}</Text>
        </View>
        <Text style={{ color: tc.foreground, fontSize: 15, lineHeight: 20, marginTop: 2 }}>{c.text}</Text>
        <Pressable hitSlop={6} onPress={() => onReply(c.author.handle)}>
          <Text style={{ color: tc.muted, fontSize: 12, fontWeight: "600", marginTop: 5 }}>Reply</Text>
        </Pressable>
      </View>
      <LikeColumn likes={c.likes} tc={tc} />
    </View>
  );
}

/** A comment plus its collapsible thread of replies. */
function CommentItem({ c, tc, onReply }: { c: Comment; tc: ThemeColors; onReply: (h: string) => void }) {
  const [open, setOpen] = useState(false);
  const replies = c.replies ?? [];
  return (
    <View>
      <CommentRow c={c} tc={tc} onReply={onReply} />
      {replies.length > 0 ? (
        <View style={{ paddingLeft: 48 }}>
          {open ? replies.map((r) => <CommentRow key={r.id} c={r} tc={tc} isReply onReply={onReply} />) : null}
          <Pressable
            hitSlop={6}
            onPress={() => setOpen((v) => !v)}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 5 }}
          >
            <View style={{ width: 24, height: 1, backgroundColor: tc.border }} />
            <Text style={{ color: tc.muted, fontSize: 12, fontWeight: "600" }}>
              {open ? "Hide replies" : replies.length === 1 ? "View 1 reply" : `View ${replies.length} replies`}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/* ----------------------------------------------------------------- the media */

function Media({ item, muted, onToggleMute, showMute }: { item: FeedItem; muted: boolean; onToggleMute: () => void; showMute: boolean }) {
  const videoUrl = item.kind === "post" ? item.videoUrl : undefined;
  const poster = item.kind === "post" ? item.imageUrl ?? item.thumbnailUrl : item.kind === "live" ? item.thumbnailUrl : undefined;
  const image = item.kind === "post" ? item.imageUrl ?? item.images?.[0] : undefined;

  return (
    <View style={StyleSheet.absoluteFill}>
      {videoUrl ? (
        <VideoPlayer url={videoUrl} poster={poster} muted={muted} style={StyleSheet.absoluteFill} />
      ) : image ? (
        <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#000" }]} />
      )}
      {videoUrl && showMute ? (
        <GlassOverlayButton
          onPress={onToggleMute}
          size={30}
          accessibilityLabel={muted ? "Unmute" : "Mute"}
          style={{ position: "absolute", top: 8, right: 8 }}
        >
          <AppIcon name="mute" size={15} color="#fff" filled />
        </GlassOverlayButton>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ the view */

export function CommentsExperience({ postId }: { postId: string }) {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const { user } = useAuth();

  const { post, comments, send: sendComment } = useComments(postId);

  const author: Author | undefined = post?.author;
  const me: Author = { id: user?.id ?? "me", name: user?.name ?? "You", handle: user?.handle ?? "you", avatarUrl: user?.avatarUrl };

  const isVideo = post?.kind === "post" && (!!post.videoUrl || post.mediaType === "video");
  const hasMedia = post?.kind === "post" ? !!(post.imageUrl || post.videoUrl || post.images?.length) : post?.kind === "live";

  // Media aspect ratio (w/h). Videos are a tall 9:16.
  const providedRatio = post?.kind === "post" && post.mediaWidth && post.mediaHeight ? post.mediaWidth / post.mediaHeight : undefined;
  const [measuredRatio, setMeasuredRatio] = useState<number | undefined>(undefined);
  const ratio = isVideo ? 9 / 16 : providedRatio ?? measuredRatio ?? 1;

  const colW = Math.min(screenW, COL_MAX);
  const isWeb = Platform.OS === "web";

  // --- media sizing: LARGE (feed) → STRIP (compact, pinned top) ---------------
  // `t` runs 0 → 1: at 0 the media is large (as it looked in the feed) and the
  // comments sit below the fold; at 1 the media is a small letterboxed strip at
  // the top and the comments have risen to fill the screen. It springs to 1 on
  // mount (the open animation) and is driven back toward 0 by a downward drag;
  // released past the threshold it dismisses back to the feed.
  const STRIP_MEDIA_H = hasMedia ? Math.round(Math.min(228, screenH * 0.27)) : 0;
  const STRIP_W = hasMedia ? Math.max(92, Math.min(Math.round(colW * 0.52), Math.round(STRIP_MEDIA_H * ratio))) : 0;
  const STRIP_BAND_H = hasMedia ? insets.top + STRIP_MEDIA_H + 26 : insets.top;
  const LARGE_MEDIA_H = hasMedia ? Math.round(Math.min(colW / ratio, screenH * 0.62)) : 0;
  const LARGE_BAND_H = hasMedia ? insets.top + LARGE_MEDIA_H : insets.top;
  const DRAG_RANGE = Math.max(240, Math.round(screenH * 0.45));

  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withSpring(1, OPEN_SPRING);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [muted, setMuted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const inputRef = useRef<TextInput>(null);

  // Band (the dark letterbox area the media lives in) grows/shrinks with `t`.
  const bandStyle = useAnimatedStyle(() => ({
    height: interpolate(t.value, [0, 1], [LARGE_BAND_H, STRIP_BAND_H], Extrapolation.CLAMP),
  }));
  // The media itself: full-width in the feed → centred compact strip when open.
  const mediaStyle = useAnimatedStyle(() => {
    const p = t.value;
    return {
      position: "absolute",
      top: interpolate(p, [0, 1], [insets.top, insets.top + 8], Extrapolation.CLAMP),
      left: interpolate(p, [0, 1], [0, (colW - STRIP_W) / 2], Extrapolation.CLAMP),
      width: interpolate(p, [0, 1], [colW, STRIP_W], Extrapolation.CLAMP),
      height: interpolate(p, [0, 1], [LARGE_MEDIA_H, STRIP_MEDIA_H], Extrapolation.CLAMP),
      borderRadius: interpolate(p, [0, 1], [0, 16], Extrapolation.CLAMP),
      overflow: "hidden",
      backgroundColor: "#000",
    };
  });
  // Grab handle fades in as the sheet settles open.
  const handleStyle = useAnimatedStyle(() => ({ opacity: interpolate(t.value, [0.5, 1], [0, 1], Extrapolation.CLAMP) }));
  // The comments + composer rise up and fade in over the compacting media.
  const sheetStyle = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0.2, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(t.value, [0, 1], [56, 0], Extrapolation.CLAMP) }],
  }));

  // --- composer / actions -----------------------------------------------------
  const [text, setText] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const shareLink = Linking.createURL(`p/${postId}`);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));

  // --- drag to dismiss --------------------------------------------------------
  // A downward drag on the media strip / grab handle (and, on native, on the
  // comments list when it's scrolled to the top) pulls `t` back toward 0, which
  // grows the media and lowers the comments; released past the threshold it
  // closes back to the feed, otherwise it springs open again. Native uses RNGH
  // Pan gestures; web drives the same `t` from DOM pointer events (RNGH's web
  // Pan fights selectable DOM + scroll views — see the list note below).
  const scrollY = useSharedValue(0);
  const listScrollHandler = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });
  const bandPan = Gesture.Pan()
    .onUpdate((e) => {
      t.value = 1 - Math.min(1, Math.max(0, e.translationY) / DRAG_RANGE);
    })
    .onEnd((e) => {
      if (e.translationY > 130 || e.velocityY > 900) runOnJS(close)();
      else t.value = withSpring(1, OPEN_SPRING);
    });
  const listNativeGesture = Gesture.Native();
  const listPan = Gesture.Pan()
    .activeOffsetY(12) // only take over on a clear downward pull
    .failOffsetY(-8) // an upward move is a normal scroll, not a drag
    .onUpdate((e) => {
      if (scrollY.value <= 0 && e.translationY > 0) t.value = 1 - Math.min(1, e.translationY / DRAG_RANGE);
    })
    .onEnd((e) => {
      if (scrollY.value <= 0 && (e.translationY > 130 || e.velocityY > 900)) runOnJS(close)();
      else t.value = withSpring(1, OPEN_SPRING);
    });
  const listGesture = Gesture.Simultaneous(listPan, listNativeGesture);

  // Web pointer drag on the media band / handle (translationY + velocity).
  const webDrag = useRef({ active: false, startY: 0, lastY: 0, lastT: 0, vy: 0 });
  const onBandPointerDown = (e: RNPointerEvent) => {
    const y = e.nativeEvent.clientY;
    webDrag.current = { active: true, startY: y, lastY: y, lastT: e.timeStamp, vy: 0 };
    try {
      (e.currentTarget as unknown as Element).setPointerCapture?.(e.nativeEvent.pointerId);
    } catch {
      // setPointerCapture can fail silently on some targets — drag still works.
    }
  };
  const onBandPointerMove = (e: RNPointerEvent) => {
    const d = webDrag.current;
    if (!d.active) return;
    const y = e.nativeEvent.clientY;
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.vy = ((y - d.lastY) / dt) * 1000;
    d.lastY = y;
    d.lastT = e.timeStamp;
    t.value = 1 - Math.min(1, Math.max(0, y - d.startY) / DRAG_RANGE);
  };
  const onBandPointerUp = (e: RNPointerEvent) => {
    const d = webDrag.current;
    if (!d.active) return;
    d.active = false;
    const translationY = Math.max(0, e.nativeEvent.clientY - d.startY);
    if (translationY > 130 || d.vy > 900) close();
    else t.value = withSpring(1, OPEN_SPRING);
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    sendComment(body, me);
  };
  const react = (emoji: string) => sendComment(emoji, me);
  const reply = (handle: string) => {
    setText((tx) => (tx.startsWith(`@${handle} `) ? tx : `@${handle} `));
    inputRef.current?.focus();
  };

  const caption = post?.caption;
  const listHeader = caption ? (
    <View style={{ flexDirection: "row", gap: 11, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 }}>
      <Avatar author={author ?? me} size={38} ring="story" />
      <View style={{ flex: 1 }}>
        <Text style={{ color: tc.foreground, fontSize: 15, lineHeight: 20 }}>
          <Text style={{ fontWeight: "700" }}>{author?.handle ?? "post"} </Text>
          {caption}
        </Text>
        {post?.createdAt ? <Text style={{ color: tc.muted, fontSize: 12, marginTop: 4 }}>{relativeTime(post.createdAt)}</Text> : null}
      </View>
    </View>
  ) : null;

  // --- the media band (pinned top, draggable) ---------------------------------
  const bandInner = (
    <>
      <Animated.View style={mediaStyle}>
        <Pressable onPress={() => setFullscreen(true)} style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="View media full screen">
          {post ? <Media item={post} muted={muted} onToggleMute={() => setMuted((m) => !m)} showMute={isVideo} /> : null}
          {post?.kind === "post" && post.imageUrl && !isVideo && providedRatio == null ? (
            <Image
              source={{ uri: post.imageUrl }}
              style={{ width: 1, height: 1, opacity: 0 }}
              onLoad={(e) => e.source.height && setMeasuredRatio(e.source.width / e.source.height)}
            />
          ) : null}
        </Pressable>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, bottom: 8, alignItems: "center" }, handleStyle]}>
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: tc.muted + "66" }} />
      </Animated.View>
    </>
  );

  // --- the comments list ------------------------------------------------------
  const list = (
    <Animated.FlatList
      data={comments}
      keyExtractor={(c: Comment) => c.id}
      renderItem={({ item: c }: { item: Comment }) => <CommentItem c={c} tc={tc} onReply={reply} />}
      ListHeaderComponent={listHeader}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingTop: 6, paddingBottom: 12 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      onScroll={listScrollHandler}
      scrollEventThrottle={16}
      style={{ flex: 1 }}
      ListEmptyComponent={
        <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 70 }}>
          <Text style={{ color: tc.muted }}>No comments yet. Say something kind.</Text>
        </View>
      }
    />
  );

  // --- the sticky composer (emoji row + input) --------------------------------
  const composer = (
    <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tc.border, backgroundColor: tc.background, paddingBottom: insets.bottom + 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 10, paddingBottom: 8 }}>
        {REACTIONS.map((e) => (
          <Pressable key={e} hitSlop={6} onPress={() => react(e)} accessibilityRole="button" accessibilityLabel={`React ${e}`}>
            <Text style={{ fontSize: 26 }}>{e}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingBottom: 6 }}>
        <Avatar author={me} size={34} />
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            backgroundColor: tc.foreground + "0d",
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: tc.border,
            borderRadius: 24,
            paddingLeft: 16,
            paddingRight: 6,
            minHeight: 46,
          }}
        >
          <TextInput
            ref={inputRef}
            style={{ flex: 1, color: tc.foreground, fontSize: 14, paddingVertical: Platform.OS === "web" ? 0 : 8 }}
            placeholder={`Add a comment for ${author?.handle ?? "this post"}`}
            placeholderTextColor={tc.muted}
            value={text}
            onChangeText={setText}
            onSubmitEditing={send}
            returnKeyType="send"
            keyboardAppearance={scheme}
          />
          {text.trim() ? (
            <Pressable
              hitSlop={6}
              onPress={send}
              accessibilityRole="button"
              accessibilityLabel="Post comment"
              style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.brand.bright, alignItems: "center", justifyContent: "center" }}
            >
              <AppIcon name="chevronUp" size={20} color={colors.brand.deep} />
            </Pressable>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingRight: 8 }}>
              <AppIcon name="image" size={20} color={tc.muted} />
              <AppIcon name="gift" size={20} color={tc.muted} />
            </View>
          )}
        </View>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: tc.background }}>
      <View style={{ flex: 1, width: colW, alignSelf: "center" }}>
        {/* Media band — pinned at the top, compacts on open, drag down to dismiss. */}
        {hasMedia ? (
          isWeb ? (
            <Animated.View
              style={[{ width: "100%", overflow: "hidden", backgroundColor: tc.background }, bandStyle, { cursor: "grab" } as object]}
              onPointerDown={onBandPointerDown}
              onPointerMove={onBandPointerMove}
              onPointerUp={onBandPointerUp}
              onPointerCancel={onBandPointerUp}
            >
              {bandInner}
            </Animated.View>
          ) : (
            <GestureDetector gesture={bandPan}>
              <Animated.View style={[{ width: "100%", overflow: "hidden", backgroundColor: tc.background }, bandStyle]}>{bandInner}</Animated.View>
            </GestureDetector>
          )
        ) : null}

        {/* Comments + sticky composer. The KeyboardAvoidingView lifts the composer
            above the native keyboard (media stays pinned, list stays scrollable). */}
        <Animated.View style={[{ flex: 1 }, sheetStyle]}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={0}
          >
            {isWeb ? list : <GestureDetector gesture={listGesture}>{list}</GestureDetector>}
            {composer}
          </KeyboardAvoidingView>
        </Animated.View>

        {/* Top bar — back + share over the media strip, always reachable. */}
        {hasMedia ? (
          <View pointerEvents="box-none" style={{ position: "absolute", top: insets.top + 6, left: 0, right: 0, height: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10 }}>
            <GlassOverlayButton size={36} onPress={close} accessibilityLabel="Back">
              <AppIcon name="back" size={22} color="#fff" />
            </GlassOverlayButton>
            <GlassOverlayButton size={36} onPress={() => setShareOpen(true)} accessibilityLabel="Share this post">
              <AppIcon name="send" size={19} color="#fff" />
            </GlassOverlayButton>
          </View>
        ) : (
          <View style={{ position: "absolute", top: insets.top + 6, left: 10 }}>
            <Pressable
              hitSlop={8}
              onPress={close}
              style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: tc.foreground + "12", alignItems: "center", justifyContent: "center" }}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <AppIcon name="back" size={22} color={tc.foreground} />
            </Pressable>
          </View>
        )}
      </View>

      {/* Full-screen media viewer — opened by tapping the media strip. */}
      <FullScreenMedia visible={fullscreen} onClose={() => setFullscreen(false)} item={post} />

      <ShareSheet visible={shareOpen} onClose={() => setShareOpen(false)} link={shareLink} title={caption ?? "A post on Kingdom Seed"} />
    </View>
  );
}
