/**
 * Full-screen post + comments interaction (Instagram Reels-style).
 *
 * The post media starts FULL-SCREEN. Dragging UP shrinks it continuously —
 * tracking the finger — until it settles as a small rounded thumbnail pinned at
 * the top, with the comments sheet revealed beneath it. Dragging the thumbnail
 * (or handle) back DOWN scales the media back to full-screen. The whole motion
 * is one continuous gesture driven by a single `progress` shared value
 * (0 = full-screen media, 1 = collapsed thumbnail + comments open), never a snap.
 *
 * Videos get the Reels treatment: a tall 9:16 frame, the poster's avatar + handle
 * overlaid on the video, and the caption shown as the first item above the list.
 *
 * Replaces the old inline "comment push-up" — this is the gesture that was missing.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  FlatList,
  StyleSheet,
  Platform,
  useWindowDimensions,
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
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VideoPlayer } from "@/components/VideoPlayer";
import { ShareSheet } from "@/components/ShareSheet";
import { colors } from "@/theme/colors";
import { useThemeColors, type ThemeColors } from "@/theme/useTheme";
import { relativeTime } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { useComments } from "@/features/comments/useComments";
import type { Comment } from "@/features/comments/sample";
import type { Author, FeedItem } from "./types";

const RED = colors.danger;
const VERIFIED_BLUE = colors.verified;
const SURFACE = colors.warm.surface;

/** The emoji reaction row, matching Instagram's order in the reference. */
const REACTIONS = ["❤️", "🙌", "🔥", "👏", "😢", "😍", "😮", "😂"];

const COL_MAX = 480; // centre a narrow column on wide (web) screens
const THUMB_VIDEO_W = 126; // collapsed video thumbnail is a tall 9:16 card
const THUMB_MAX_H = 232; // cap for the collapsed thumbnail height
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
          {c.author.verified ? <AppIcon name="verified" size={12} color={VERIFIED_BLUE} filled /> : null}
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
        <Pressable
          onPress={onToggleMute}
          style={{ position: "absolute", bottom: 12, right: 12, width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" }}
          accessibilityRole="button"
          accessibilityLabel={muted ? "Unmute" : "Mute"}
        >
          <AppIcon name="mute" size={17} color="#fff" filled />
        </Pressable>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ the view */

export function CommentsExperience({ postId }: { postId: string }) {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const { user } = useAuth();

  const { post, comments, send: sendComment } = useComments(postId);

  const author: Author | undefined = post?.author;
  const me: Author = { id: user?.id ?? "me", name: user?.name ?? "You", handle: user?.handle ?? "you", avatarUrl: user?.avatarUrl };

  const isVideo = post?.kind === "post" && (!!post.videoUrl || post.mediaType === "video");
  const hasMedia = post?.kind === "post" ? !!(post.imageUrl || post.videoUrl || post.images?.length) : post?.kind === "live";

  // Media aspect ratio (w/h) for the collapsed thumbnail. Videos are a tall 9:16.
  const providedRatio = post?.kind === "post" && post.mediaWidth && post.mediaHeight ? post.mediaWidth / post.mediaHeight : undefined;
  const [measuredRatio, setMeasuredRatio] = useState<number | undefined>(undefined);
  const ratio = isVideo ? 9 / 16 : providedRatio ?? measuredRatio ?? 1;

  const colW = Math.min(screenW, COL_MAX);

  // --- collapsed thumbnail geometry -----------------------------------------
  const thumb = useMemo(() => {
    let w: number;
    let h: number;
    if (isVideo) {
      w = THUMB_VIDEO_W;
      h = Math.min(THUMB_MAX_H, Math.round(w / ratio));
    } else if (ratio < 1) {
      // portrait image
      h = THUMB_MAX_H;
      w = Math.min(Math.round(colW * 0.56), Math.round(h * ratio));
      h = Math.round(w / ratio);
    } else {
      // square / landscape image
      w = Math.round(colW * 0.46);
      h = Math.min(THUMB_MAX_H, Math.round(w / ratio));
    }
    return { w, h };
  }, [isVideo, ratio, colW]);

  const thumbTop = insets.top + 10;
  const thumbLeft = (colW - thumb.w) / 2;
  const headerBottom = thumbTop + thumb.h + 26; // where the comments sheet begins

  // --- drag → progress (0 full media … 1 collapsed + comments open) ----------
  // Always start full-screen; the post may still be loading (backend), so only
  // auto-open once we know a loaded post has no media to shrink.
  const progress = useSharedValue(0);
  const startProgress = useSharedValue(0);
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    if (post && !hasMedia) {
      progress.value = 1;
      setOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post, hasMedia]);

  const settle = (toOpen: boolean) => {
    setOpen(toOpen);
    if (toOpen) setMuted(true); // the thumbnail is silent; sound only full-screen
  };
  // Tap fallbacks (mouse users / discoverability): open from the hint, and tap
  // the collapsed thumbnail to blow it back up to full-screen.
  const setSheet = (toOpen: boolean) => {
    progress.value = withSpring(toOpen ? 1 : 0, SPRING);
    settle(toOpen);
  };

  const DRAG = Math.max(240, screenH * 0.42);
  const pan = Gesture.Pan()
    .enabled(hasMedia)
    .onBegin(() => {
      startProgress.value = progress.value;
    })
    .onUpdate((e) => {
      // Dragging up (negative translationY) opens; down closes. Continuous.
      const next = startProgress.value + -e.translationY / DRAG;
      progress.value = Math.min(1, Math.max(0, next));
    })
    .onEnd((e) => {
      const fastUp = e.velocityY < -500;
      const fastDown = e.velocityY > 500;
      const toOpen = fastUp ? true : fastDown ? false : progress.value > 0.5;
      progress.value = withSpring(toOpen ? 1 : 0, SPRING);
      runOnJS(settle)(toOpen);
    });
  // A quick tap on the collapsed thumbnail re-expands it (never fires while
  // full-screen, so it can't clash with the mute button). Raced with the pan so
  // a drag is still a drag.
  const tap = Gesture.Tap()
    .enabled(hasMedia)
    .maxDuration(260)
    .onEnd(() => {
      if (progress.value > 0.5) {
        progress.value = withSpring(0, SPRING);
        runOnJS(settle)(false);
      }
    });
  const gesture = Gesture.Race(pan, tap);

  // Drag zone: full screen when closed, only the thumbnail/handle strip when open,
  // so the comments list below is free to scroll once the sheet is open.
  const dragZoneStyle = useAnimatedStyle(() => ({
    height: interpolate(progress.value, [0, 1], [screenH, headerBottom], Extrapolation.CLAMP),
  }));

  const mediaStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      position: "absolute",
      left: interpolate(p, [0, 1], [0, thumbLeft], Extrapolation.CLAMP),
      top: interpolate(p, [0, 1], [0, thumbTop], Extrapolation.CLAMP),
      width: interpolate(p, [0, 1], [colW, thumb.w], Extrapolation.CLAMP),
      height: interpolate(p, [0, 1], [screenH, thumb.h], Extrapolation.CLAMP),
      borderRadius: interpolate(p, [0, 1], [0, 18], Extrapolation.CLAMP),
      overflow: "hidden",
      backgroundColor: "#000",
    };
  });

  // Author badge over the video — fades out as the media collapses.
  const overlayStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.35], [1, 0], Extrapolation.CLAMP) }));
  // "Drag up for comments" hint — only while full-screen.
  const hintStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.18], [1, 0], Extrapolation.CLAMP) }));
  // The handle under the thumbnail — fades in as it opens.
  const handleStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0.4, 0.85], [0, 1], Extrapolation.CLAMP) }));
  // The comments sheet — revealed beneath the shrinking media.
  const sheetStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0.08, 0.5], [0, 1], Extrapolation.CLAMP) }));

  // --- composer --------------------------------------------------------------
  const [text, setText] = useState("");
  const inputRef = useRef<TextInput>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const shareLink = Linking.createURL(`p/${postId}`);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));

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
    <View style={{ flex: 1, backgroundColor: colors.warm.bg }}>
      <View style={{ flex: 1, width: colW, alignSelf: "center" }}>
        {/* Comments sheet — sits beneath the media, revealed as it shrinks. */}
        <Animated.View
          pointerEvents={open ? "auto" : "none"}
          style={[
            {
              position: "absolute",
              top: headerBottom,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: SURFACE,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
            },
            sheetStyle,
          ]}
        >
          <View style={{ flex: 1 }}>
            <FlatList
              data={comments}
              keyExtractor={(c) => c.id}
              renderItem={({ item: c }) => <CommentItem c={c} tc={tc} onReply={reply} />}
              ListHeaderComponent={header}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingTop: 8, paddingBottom: 8 }}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 70 }}>
                  <Text style={{ color: tc.muted }}>No comments yet. Say something kind.</Text>
                </View>
              }
            />

            {/* Pinned emoji reaction row (does not scroll). */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 8, paddingBottom: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tc.border }}>
              {REACTIONS.map((e) => (
                <Pressable key={e} hitSlop={6} onPress={() => react(e)} accessibilityRole="button" accessibilityLabel={`React ${e}`}>
                  <Text style={{ fontSize: 27 }}>{e}</Text>
                </Pressable>
              ))}
            </View>

            {/* Pinned composer (does not scroll). */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingTop: 4, paddingBottom: insets.bottom + 8 }}>
              <Avatar author={me} size={34} />
              <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: tc.foreground + "0d", borderWidth: 1, borderColor: tc.border, borderRadius: 24, paddingLeft: 16, paddingRight: 12, minHeight: 46 }}>
                <TextInput
                  ref={inputRef}
                  style={{ flex: 1, color: tc.foreground, fontSize: 14, paddingVertical: Platform.OS === "web" ? 0 : 8 }}
                  placeholder={`Add a comment for ${author?.handle ?? "this post"}`}
                  placeholderTextColor={tc.muted}
                  value={text}
                  onChangeText={setText}
                  onSubmitEditing={send}
                  returnKeyType="send"
                />
                {text.trim() ? (
                  <Pressable hitSlop={6} onPress={send} accessibilityRole="button" accessibilityLabel="Post comment">
                    <Text style={{ color: colors.brand.bright, fontWeight: "700", fontSize: 14 }}>Post</Text>
                  </Pressable>
                ) : (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <AppIcon name="image" size={22} color={tc.muted} />
                    <View style={{ borderWidth: 1.5, borderColor: tc.muted, borderRadius: 6, paddingHorizontal: 4, paddingVertical: 1 }}>
                      <Text style={{ color: tc.muted, fontSize: 10, fontWeight: "800" }}>GIF</Text>
                    </View>
                  </View>
                )}
              </View>
              <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel="Send a gift">
                <AppIcon name="gift" size={24} color={tc.foreground} />
              </Pressable>
            </View>
          </View>
        </Animated.View>

        {/* Drag handle just below the thumbnail (fades in when open). */}
        <Animated.View pointerEvents="none" style={[{ position: "absolute", top: thumbTop + thumb.h + 9, left: 0, right: 0, alignItems: "center" }, handleStyle]}>
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: tc.muted + "66" }} />
        </Animated.View>

        {/* Drag zone — the media is the gesture surface (full-screen when closed,
            the thumbnail when open). Dragging it is what shrinks / re-expands. */}
        <GestureDetector gesture={gesture}>
          <Animated.View style={[{ position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" }, dragZoneStyle]}>
            <Animated.View style={mediaStyle}>
              {post ? <Media item={post} muted={muted} onToggleMute={() => setMuted((m) => !m)} showMute={!open} /> : null}
              {post?.kind === "post" && post.imageUrl && !isVideo && providedRatio == null ? (
                <Image
                  source={{ uri: post.imageUrl }}
                  style={{ width: 1, height: 1, opacity: 0 }}
                  onLoad={(e) => e.source.height && setMeasuredRatio(e.source.width / e.source.height)}
                />
              ) : null}

              {/* Poster avatar + handle over the video (Reels-style), fades as it collapses. */}
              {isVideo && author ? (
                <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 14, top: insets.top + 54, flexDirection: "row", alignItems: "center", gap: 9 }, overlayStyle]}>
                  <Avatar author={author} size={38} ring="story" />
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14, textShadowColor: "rgba(0,0,0,0.6)", textShadowRadius: 4 }}>{author.handle}</Text>
                    {author.verified ? <AppIcon name="verified" size={13} color={VERIFIED_BLUE} filled /> : null}
                  </View>
                </Animated.View>
              ) : null}
            </Animated.View>

            {/* Drag-up hint — tappable (opens the sheet), only visible while full-screen. */}
            <Animated.View pointerEvents={open ? "none" : "box-none"} style={[{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 22, alignItems: "center" }, hintStyle]}>
              <Pressable onPress={() => setSheet(true)} hitSlop={12} style={{ alignItems: "center", gap: 2, paddingHorizontal: 20, paddingVertical: 6 }} accessibilityRole="button" accessibilityLabel="Open comments">
                <AppIcon name="chevronUp" size={22} color="rgba(255,255,255,0.92)" />
                <Text style={{ color: "rgba(255,255,255,0.92)", fontSize: 13, fontWeight: "600", textShadowColor: "rgba(0,0,0,0.6)", textShadowRadius: 4 }}>
                  {post && post.commentCount > 0 ? `View ${post.commentCount} comments` : "Comments"}
                </Text>
              </Pressable>
            </Animated.View>
          </Animated.View>
        </GestureDetector>

        {/* Top bar — back + share, always reachable. */}
        <View pointerEvents="box-none" style={{ position: "absolute", top: insets.top + 6, left: 0, right: 0, height: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10 }}>
          <Pressable
            hitSlop={8}
            onPress={close}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center" }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <AppIcon name="back" size={22} color="#fff" />
          </Pressable>
          <Pressable
            hitSlop={8}
            onPress={() => setShareOpen(true)}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center" }}
            accessibilityRole="button"
            accessibilityLabel="Share this post"
          >
            <AppIcon name="send" size={19} color="#fff" />
          </Pressable>
        </View>
      </View>

      <ShareSheet visible={shareOpen} onClose={() => setShareOpen(false)} link={shareLink} title={caption ?? "A post on Kingdom Seed"} />
    </View>
  );
}
