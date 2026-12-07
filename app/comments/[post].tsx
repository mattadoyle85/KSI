import { useRef, useState } from "react";
import { View, Text, Pressable, FlatList, TextInput, KeyboardAvoidingView, Platform, StyleSheet, useWindowDimensions } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import * as Linking from "expo-linking";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { ShareSheet } from "@/components/ShareSheet";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors, type ThemeColors } from "@/theme/useTheme";
import { relativeTime } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { EMOJI_ROW, type Comment } from "@/features/comments/sample";
import { useComments } from "@/features/comments/useComments";
import type { Author } from "@/features/feed/types";

const RED = colors.danger;

/** Heart + like count, stacked on the right of a comment (Instagram-style). */
function LikeColumn({ likes, tc }: { likes?: number; tc: ThemeColors }) {
  const [liked, setLiked] = useState(false);
  const n = (likes ?? 0) + (liked ? 1 : 0);
  return (
    <Pressable hitSlop={6} onPress={() => setLiked((v) => !v)} style={{ alignItems: "center", width: 30, paddingTop: 3 }}>
      <AppIcon name="heart" size={16} color={liked ? RED : tc.muted} filled={liked} />
      {n > 0 ? <Text style={{ color: tc.muted, fontSize: 11, marginTop: 3 }}>{n}</Text> : null}
    </Pressable>
  );
}

function CommentRow({ c, tc, isReply, onReply }: { c: Comment; tc: ThemeColors; isReply?: boolean; onReply: (handle: string) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingVertical: 7 }}>
      <Avatar author={c.author} size={isReply ? 28 : 36} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
          <Text style={{ color: tc.foreground, fontSize: 13, fontWeight: "600" }}>{c.author.handle}</Text>
          <Text style={{ color: tc.muted, fontSize: 12 }}>{c.time}</Text>
          {c.authorLiked ? (
            <Text style={{ fontSize: 11 }}>
              ❤️ <Text style={{ color: tc.muted, fontSize: 12 }}>by author</Text>
            </Text>
          ) : null}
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
        <View style={{ paddingLeft: 46 }}>
          {open ? replies.map((r) => <CommentRow key={r.id} c={r} tc={tc} isReply onReply={onReply} />) : null}
          <Pressable hitSlop={6} onPress={() => setOpen((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 5 }}>
            <View style={{ width: 22, height: 1, backgroundColor: tc.border }} />
            <Text style={{ color: tc.muted, fontSize: 12, fontWeight: "600" }}>
              {open ? "Hide replies" : replies.length === 1 ? "View 1 reply" : `View ${replies.length} replies`}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export default function Comments() {
  const tc = useThemeColors();
  const { post } = useLocalSearchParams<{ post: string }>();
  const postId = post ?? "";
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { user } = useAuth();

  const { post: item, comments, send: sendComment } = useComments(postId);
  const [text, setText] = useState("");
  const inputRef = useRef<TextInput>(null);

  const me: Author = { id: user?.id ?? "me", name: user?.name ?? "You", handle: "you" };
  const [shareOpen, setShareOpen] = useState(false);
  const shareLink = Linking.createURL(`p/${postId}`);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));

  // Swipe the sheet down (from the grabber/header) to dismiss, Instagram-style.
  const ty = useSharedValue(0);
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ty.value }] }));
  const dragToClose = Gesture.Pan()
    .onUpdate((e) => {
      ty.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        ty.value = withTiming(height, { duration: 200, easing: Easing.in(Easing.cubic) }, (f) => {
          if (f) runOnJS(close)();
        });
      } else {
        ty.value = withSpring(0, { damping: 30, stiffness: 300, mass: 0.8 });
      }
    });

  const send = () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    sendComment(body, me);
  };

  const reply = (handle: string) => {
    setText((t) => (t.startsWith(`@${handle} `) ? t : `@${handle} `));
    inputRef.current?.focus();
  };

  return (
    <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }}>
      {/* Tap the area above the sheet to dismiss, Instagram-style. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close comments" />
      <Animated.View pointerEvents="box-none" style={[{ flex: 1, justifyContent: "flex-end" }, sheetStyle]}>
        <KeyboardAvoidingView className="bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ height: "92%", borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: "hidden" }}>
          {/* Grabber + title — drag this area down to dismiss. */}
          <GestureDetector gesture={dragToClose}>
            <View>
              <View className="items-center pt-2">
                <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: tc.muted + "66" }} />
              </View>
              <View className="flex-row items-center justify-center h-12 border-b border-border">
                <Text className="font-semibold text-base text-foreground">Comments</Text>
                <Pressable hitSlop={8} onPress={() => setShareOpen(true)} style={{ position: "absolute", right: 16 }} accessibilityLabel="Share this post">
                  <AppIcon name="send" size={22} color={tc.foreground} />
                </Pressable>
              </View>
            </View>
          </GestureDetector>

      {/* Pinned post caption */}
      {item?.caption ? (
        <View className="flex-row gap-3 px-4 py-3 border-b border-border">
          <Avatar author={item.author} size={36} />
          <View className="flex-1">
            <Text style={{ color: tc.foreground, fontSize: 15, lineHeight: 20 }}>
              <Text style={{ fontWeight: "700" }}>{item.author.handle} </Text>
              {item.caption}
            </Text>
            <Text className="text-xs text-muted mt-1">{relativeTime(item.createdAt)}</Text>
          </View>
        </View>
      ) : null}

      {/* Comments */}
      <FlatList
        data={comments}
        keyExtractor={(c) => c.id}
        renderItem={({ item: c }) => <CommentItem c={c} tc={tc} onReply={reply} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingVertical: 4 }}
        ListEmptyComponent={
          <View className="items-center justify-center py-24">
            <Text className="text-muted">No comments yet. Say something kind.</Text>
          </View>
        }
      />

      {/* Quick-reaction row */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 8, borderTopWidth: 1, borderTopColor: tc.border }}>
        {EMOJI_ROW.map((e) => (
          <Pressable key={e} hitSlop={6} onPress={() => setText((t) => t + e)}>
            <Text style={{ fontSize: 24 }}>{e}</Text>
          </Pressable>
        ))}
      </View>

      {/* Composer */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingTop: 2, paddingBottom: 8 }}>
        <Avatar author={me} size={34} />
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: tc.foreground + "0d", borderWidth: 1, borderColor: tc.border, borderRadius: 22, paddingHorizontal: 16, height: 44 }}>
          <TextInput
            ref={inputRef}
            style={{ flex: 1, color: tc.foreground, fontSize: 14 }}
            placeholder="What do you think of this?"
            placeholderTextColor={tc.muted}
            value={text}
            onChangeText={setText}
            onSubmitEditing={send}
            returnKeyType="send"
          />
          <AppIcon name="image" size={22} color={tc.muted} />
          <View style={{ borderWidth: 1.5, borderColor: tc.muted, borderRadius: 6, paddingHorizontal: 4, paddingVertical: 1 }}>
            <Text style={{ color: tc.muted, fontSize: 10, fontWeight: "800" }}>GIF</Text>
          </View>
        </View>
        {text.trim() ? (
          <Pressable hitSlop={6} onPress={send}>
            <Text style={{ color: colors.brand.bright, fontWeight: "700", fontSize: 15 }}>Post</Text>
          </Pressable>
        ) : null}
      </View>
          <View style={{ height: insets.bottom + 8 }} />
        </KeyboardAvoidingView>
      </Animated.View>
      <ShareSheet visible={shareOpen} onClose={() => setShareOpen(false)} link={shareLink} title={item?.caption ?? "A post on Kingdom Seed"} />
    </View>
  );
}
