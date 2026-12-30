/**
 * Post + comments interaction.
 *
 * The comments open as a sheet OVER the content: the media sits at a normal size
 * at the top and the comments fill the space below it. Only when the user taps
 * INTO the composer does the media shrink to a mini thumbnail pinned at the top,
 * giving the comments the full height; blurring (or tapping the thumbnail) grows
 * the media back. The media size is driven by the composer focus state (a single
 * `progress` shared value, 0 = normal media, 1 = mini thumbnail), not by dragging.
 *
 * Videos show the poster's avatar + handle overlaid; the caption is the first
 * item above the list. The whole screen is theme-aware for dark mode.
 */
import { useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  Platform,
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
const SPRING = { damping: 32, stiffness: 320, mass: 0.9 } as const;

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
          size={34}
          accessibilityLabel={muted ? "Unmute" : "Mute"}
          style={{ position: "absolute", top: 12, right: 12 }}
        >
          <AppIcon name="mute" size={17} color="#fff" filled />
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

  // --- media sizing: NORMAL (resting) → MINI (composer focused) ---------------
  // The comments sheet is always open BELOW the media. At rest the media sits at
  // a normal size; when the composer is focused the media shrinks to a mini
  // thumbnail pinned at the top, giving the comments the full height. The media
  // size is driven by the composer/drawer state — not by dragging the media.
  const NORMAL_H = hasMedia ? Math.round(Math.min(colW / ratio, screenH * (isVideo ? 0.5 : 0.46))) : 0;
  const THUMB_H = 76;
  const THUMB_W = hasMedia ? Math.max(48, Math.min(132, Math.round(THUMB_H * ratio))) : 0;
  const MINI_H = hasMedia ? THUMB_H + 18 : 0;

  const progress = useSharedValue(0); // 0 = media normal, 1 = media mini
  const dragY = useSharedValue(0); // downward drag offset for drag-to-dismiss
  const [focused, setFocused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const openComposer = () => {
    setFocused(true);
    setMuted(true); // the mini thumbnail is silent
    progress.value = withSpring(1, SPRING);
  };
  const closeComposer = () => {
    setFocused(false);
    progress.value = withSpring(0, SPRING);
  };

  const bandStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [NORMAL_H, MINI_H], Extrapolation.CLAMP),
  }));
  const mediaStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      position: "absolute",
      top: interpolate(p, [0, 1], [0, 8], Extrapolation.CLAMP),
      left: interpolate(p, [0, 1], [0, (colW - THUMB_W) / 2], Extrapolation.CLAMP),
      width: interpolate(p, [0, 1], [colW, THUMB_W], Extrapolation.CLAMP),
      height: interpolate(p, [0, 1], [NORMAL_H, THUMB_H], Extrapolation.CLAMP),
      borderRadius: interpolate(p, [0, 1], [0, 16], Extrapolation.CLAMP),
      overflow: "hidden",
      backgroundColor: "#000",
    };
  });
  // Author badge over a video fades out as the media collapses to a thumbnail.
  const overlayStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.4], [1, 0], Extrapolation.CLAMP) }));
  // The whole column follows a downward drag for feedback (drag-to-dismiss).
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.value }] }));
  // The media resizes (shrinks a touch) as the comments are dragged down —
  // iOS-style interactive dismiss, so the image visibly responds to the slide.
  const mediaDragStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(Math.max(0, dragY.value), [0, 320], [1, 0.9], Extrapolation.CLAMP) }],
  }));

  // --- composer / actions -----------------------------------------------------
  const [text, setText] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const shareLink = Linking.createURL(`p/${postId}`);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));

  // Drag-to-dismiss (item 2). A downward drag on the grab-handle / "Comments"
  // header drags the whole column down; past ~120px or a fast flick we close()
  // back to the feed, otherwise it springs back to rest. This lives on the
  // header only (not the list or composer) so it never fights scrolling or
  // typing, and it stays active regardless of composer focus / keyboard state.
  //
  // DESKTOP-WEB FIX: RNGH's web build IS pointer-based and *should* drive this
  // Pan with a mouse, but on this build the Pan doesn't activate for a mouse —
  // the header wraps selectable/focusable DOM nodes (the "Comments" label +
  // Pressable) and the browser's own mouse defaults (text selection, plus
  // setPointerCapture silently failing — RNGH's own source notes this) pre-empt
  // the pointer stream, so touch works but a mouse drag doesn't. Rather than
  // fight that, on web we drive the SAME `dragY` shared value from DOM pointer
  // events (onPointerDown/Move/Up), which react-native-web maps from real
  // PointerEvents that fire for a mouse AND touch. Native keeps the Gesture.Pan
  // path below untouched. `endDismiss` is the shared threshold logic.
  const isWeb = Platform.OS === "web";
  const endDismiss = (translationY: number, velocityY: number) => {
    if (translationY > 120 || velocityY > 900) {
      close();
    } else {
      dragY.value = withSpring(0, SPRING);
    }
  };
  const dismissGesture = Gesture.Pan()
    .onUpdate((e) => {
      dragY.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        runOnJS(close)();
      } else {
        dragY.value = withSpring(0, SPRING);
      }
    });
  // Drag the COMMENTS LIST itself down to dismiss (item 1). The CEO: you should
  // be able to "slide the comments down" — not just grab the little handle — and
  // the image should resize as you do. On native we track the list's scroll
  // offset; when it's at the top, a downward drag pulls the whole sheet down via
  // the SAME `dragY` (which also shrinks the media through mediaDragStyle) and,
  // past the threshold, closes. It's composed `Simultaneous` with the list's own
  // native scroll so ordinary scrolling is untouched. Web keeps the header
  // pointer-drag below (RNGH's web Pan fights a scroll view — see the note
  // above), so this list-drag is gated to native only.
  const scrollY = useSharedValue(0);
  const listScrollHandler = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
    },
  });
  const listNativeGesture = Gesture.Native();
  const listPan = Gesture.Pan()
    .activeOffsetY(12) // only take over on a clear downward pull
    .failOffsetY(-8) // an upward move is a normal scroll, not a drag
    .onUpdate((e) => {
      if (progress.value > 0.01) return; // not while the composer / mini media is up
      if (scrollY.value <= 0 && e.translationY > 0) dragY.value = e.translationY;
    })
    .onEnd((e) => {
      if (dragY.value <= 0) return;
      if (e.translationY > 120 || e.velocityY > 900) runOnJS(close)();
      else dragY.value = withSpring(0, SPRING);
    });
  const listGesture = Gesture.Simultaneous(listPan, listNativeGesture);

  // Web mouse/pointer drag state (translationY + a running velocity estimate).
  const webDrag = useRef({ active: false, startY: 0, lastY: 0, lastT: 0, vy: 0 });
  const onHeaderPointerDown = (e: RNPointerEvent) => {
    const y = e.nativeEvent.clientY;
    webDrag.current = { active: true, startY: y, lastY: y, lastT: e.timeStamp, vy: 0 };
    try {
      (e.currentTarget as unknown as Element).setPointerCapture?.(e.nativeEvent.pointerId);
    } catch {
      // setPointerCapture can fail silently on some targets — drag still works.
    }
  };
  const onHeaderPointerMove = (e: RNPointerEvent) => {
    const d = webDrag.current;
    if (!d.active) return;
    const y = e.nativeEvent.clientY;
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.vy = ((y - d.lastY) / dt) * 1000; // px per second
    d.lastY = y;
    d.lastT = e.timeStamp;
    dragY.value = Math.max(0, y - d.startY);
  };
  const onHeaderPointerUp = (e: RNPointerEvent) => {
    const d = webDrag.current;
    if (!d.active) return;
    d.active = false;
    const translationY = Math.max(0, e.nativeEvent.clientY - d.startY);
    endDismiss(translationY, d.vy);
    // A plain tap (no real drag) on the header while the composer is focused
    // blurs the input (grows the mini media back) — pointer-capture can swallow
    // the inner Pressable's press on web, so mirror it here.
    if (translationY < 6 && focused) inputRef.current?.blur();
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    sendComment(body, me);
  };
  const react = (emoji: string) => sendComment(emoji, me);
  const reply = (handle: string) => {
    setText((t) => (t.startsWith(`@${handle} `) ? t : `@${handle} `));
    inputRef.current?.focus();
  };

  const caption = post?.caption;
  const header = caption ? (
    <View style={{ flexDirection: "row", gap: 11, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 }}>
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

  return (
    <View style={{ flex: 1, backgroundColor: tc.background }}>
      <Animated.View style={[{ flex: 1, width: colW, alignSelf: "center" }, sheetStyle]}>
        {/* Media band — sits above the comments. Tapping it (normal OR mini)
            opens the full-screen viewer. Shrinks to a mini thumbnail when the
            composer is focused; tapping the header grows it back. */}
        {hasMedia ? (
          <Animated.View style={[{ width: "100%", overflow: "hidden", backgroundColor: tc.background }, bandStyle, mediaDragStyle]}>
            <Pressable onPress={() => setFullscreen(true)} style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="View media full screen">
              <Animated.View style={mediaStyle}>
                {post ? <Media item={post} muted={muted} onToggleMute={() => setMuted((m) => !m)} showMute={isVideo && !focused} /> : null}
                {post?.kind === "post" && post.imageUrl && !isVideo && providedRatio == null ? (
                  <Image
                    source={{ uri: post.imageUrl }}
                    style={{ width: 1, height: 1, opacity: 0 }}
                    onLoad={(e) => e.source.height && setMeasuredRatio(e.source.width / e.source.height)}
                  />
                ) : null}

                {/* Poster avatar + handle over the video, fades as it collapses. */}
                {isVideo && author ? (
                  <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 14, top: insets.top + 50, flexDirection: "row", alignItems: "center", gap: 9 }, overlayStyle]}>
                    <Avatar author={author} size={38} ring="story" />
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                      <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14, textShadowColor: "rgba(0,0,0,0.6)", textShadowRadius: 4 }}>{author.handle}</Text>
                      {author.verified ? <VerifiedBadge size={13} /> : null}
                    </View>
                  </Animated.View>
                ) : null}
              </Animated.View>
            </Pressable>
          </Animated.View>
        ) : null}

        {/* Comments sheet — always open, fills the space below the media. */}
        <View
          style={{
            flex: 1,
            backgroundColor: tc.background,
            borderTopLeftRadius: hasMedia ? 20 : 0,
            borderTopRightRadius: hasMedia ? 20 : 0,
            marginTop: hasMedia ? -14 : 0,
            overflow: "hidden",
          }}
        >
          {/* COMPOSER PLACEMENT — item 3.
              Matt: "move the comment input/send box ... to the top of the media
              so it's obvious it's there." Interpreted here as: pin the composer at
              the TOP of the comments sheet, directly beneath the media band and
              ABOVE the grab handle / "Comments" title and the list — so it's the
              first thing visible when comments open. If Matt actually meant it
              overlaid on the media itself, or somewhere else, relocate this single
              block. The input-pill styling is unchanged; only the container's
              vertical padding was adjusted now that it sits at the top rather than
              above the home indicator. Focusing it still shrinks the media to the
              mini thumbnail (onFocus -> openComposer) and blur grows it back.
              When the post has NO media the sheet is flush to the top of the
              screen, so the composer takes the top safe-area inset plus clearance
              for the absolutely-positioned back button (top: insets.top+6, 36px). */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingTop: hasMedia ? 10 : insets.top + 52, paddingBottom: 8 }}>
            <Avatar author={me} size={34} />
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: tc.foreground + "0d", borderWidth: StyleSheet.hairlineWidth, borderColor: tc.border, borderRadius: 24, paddingLeft: 16, paddingRight: 12, minHeight: 46 }}>
              <TextInput
                ref={inputRef}
                style={{ flex: 1, color: tc.foreground, fontSize: 14, paddingVertical: Platform.OS === "web" ? 0 : 8 }}
                placeholder={`Add a comment for ${author?.handle ?? "this post"}`}
                placeholderTextColor={tc.muted}
                value={text}
                onChangeText={setText}
                onFocus={openComposer}
                onBlur={closeComposer}
                onSubmitEditing={send}
                returnKeyType="send"
                keyboardAppearance={scheme}
              />
              {text.trim() ? (
                <Pressable hitSlop={6} onPress={send} accessibilityRole="button" accessibilityLabel="Post comment">
                  <Text style={{ color: colors.brand.bright, fontWeight: "700", fontSize: 14 }}>Post</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Grab handle + "Comments" title — also the drag-to-dismiss target
              (item 2). A plain tap on it (when the composer is focused) blurs the
              input and grows the mini media back. On web the drag is driven by
              DOM pointer events so a mouse works; native keeps the Gesture.Pan. */}
          {(() => {
            const grab = (
              <Pressable
                onPress={focused ? () => inputRef.current?.blur() : undefined}
                style={{ alignSelf: "stretch", alignItems: "center" }}
              >
                {hasMedia ? <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: tc.muted + "55", marginBottom: 8 }} /> : null}
                <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 16 }}>Comments</Text>
              </Pressable>
            );
            return isWeb ? (
              <View
                onPointerDown={onHeaderPointerDown}
                onPointerMove={onHeaderPointerMove}
                onPointerUp={onHeaderPointerUp}
                onPointerCancel={onHeaderPointerUp}
                // userSelect:none stops the mouse selecting the label mid-drag;
                // cursor hints that the header is grabbable. (cast: RN's
                // CursorValue type doesn't include "grab", but web honours it.)
                style={[{ alignItems: "center", paddingTop: 8, paddingBottom: 8 }, { userSelect: "none", cursor: "grab" } as object]}
              >
                {grab}
              </View>
            ) : (
              <GestureDetector gesture={dismissGesture}>
                <View style={{ alignItems: "center", paddingTop: 8, paddingBottom: 8 }}>{grab}</View>
              </GestureDetector>
            );
          })()}
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: tc.border }} />

          {(() => {
            const list = (
              <Animated.FlatList
                data={comments}
                keyExtractor={(c: Comment) => c.id}
                renderItem={({ item: c }: { item: Comment }) => <CommentItem c={c} tc={tc} onReply={reply} />}
                ListHeaderComponent={header}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingTop: 8, paddingBottom: 8 }}
                keyboardShouldPersistTaps="handled"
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
            // Native: the list is draggable (pull down to dismiss). Web keeps the
            // plain list + header pointer-drag.
            return isWeb ? list : <GestureDetector gesture={listGesture}>{list}</GestureDetector>;
          })()}

          {/* Pinned emoji reaction row — now the bottom-most pinned element, so
              it carries the home-indicator inset the composer used to hold. */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 8, paddingBottom: insets.bottom + 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tc.border }}>
            {REACTIONS.map((e) => (
              <Pressable key={e} hitSlop={6} onPress={() => react(e)} accessibilityRole="button" accessibilityLabel={`React ${e}`}>
                <Text style={{ fontSize: 27 }}>{e}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Top bar — back + share over the media, always reachable. */}
        {hasMedia ? (
          <View pointerEvents="box-none" style={{ position: "absolute", top: insets.top + 6, left: 0, right: 0, height: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10 }}>
            <GlassOverlayButton
              size={36}
              onPress={close}
              accessibilityLabel="Back"
            >
              <AppIcon name="back" size={22} color="#fff" />
            </GlassOverlayButton>
            <GlassOverlayButton
              size={36}
              onPress={() => setShareOpen(true)}
              accessibilityLabel="Share this post"
            >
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
      </Animated.View>

      {/* Full-screen media viewer (item 1) — opened by tapping the media in
          either its normal or mini state; dismiss returns here. */}
      <FullScreenMedia visible={fullscreen} onClose={() => setFullscreen(false)} item={post} />

      <ShareSheet visible={shareOpen} onClose={() => setShareOpen(false)} link={shareLink} title={caption ?? "A post on Kingdom Seed"} />
    </View>
  );
}
