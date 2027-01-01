/**
 * Comments overlay — an Instagram-style dialog that floats over the post rather
 * than pushing it around. On phones it's a bottom sheet (grab handle, slides up
 * from the bottom); on wide/desktop web it's a centered dialog. Tapping the
 * dimmed backdrop, swiping isn't needed — the backdrop + grab handle close it.
 *
 * Layout mirrors IG's sheet: a centered "Comments" title with a share button,
 * a scrollable list of avatar / name + time / text / Reply / "View N replies"
 * rows with a heart + like-count stacked on the right, a horizontal emoji
 * quick-reaction row, and a composer (your avatar + rounded field + GIF).
 */
import { useRef, useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Modal, StyleSheet, useWindowDimensions, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { ShareButton } from "@/components/ShareButton";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useComments } from "./useComments";
import { EMOJI_ROW, type Comment } from "./sample";
import type { Author } from "@/features/feed/types";

export function CommentsSheet({
  visible,
  onClose,
  postId,
  me,
  shareLink,
  shareTitle,
}: {
  visible: boolean;
  onClose: () => void;
  postId: string;
  me: Author;
  shareLink?: string;
  shareTitle?: string;
}) {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = Platform.OS === "web" && width >= 768;
  const { comments, send } = useComments(postId);
  const [text, setText] = useState("");
  const inputRef = useRef<TextInput>(null);

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    send(body, me);
  };

  return (
    <Modal visible={visible} transparent animationType={wide ? "fade" : "slide"} onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: wide ? "center" : "flex-end", alignItems: "center" }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close comments" />
        <View
          className="bg-card"
          style={{
            width: wide ? Math.min(540, width - 32) : "100%",
            height: wide ? undefined : height * 0.82,
            maxHeight: wide ? Math.min(height - 72, 760) : height * 0.9,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            borderBottomLeftRadius: wide ? 24 : 0,
            borderBottomRightRadius: wide ? 24 : 0,
            overflow: "hidden",
          }}
        >
          {/* Grab handle (phones) */}
          {!wide ? <View style={{ alignSelf: "center", marginTop: 8, width: 40, height: 4, borderRadius: 2, backgroundColor: tc.muted + "66" }} /> : null}

          {/* Header: centered title + share button */}
          <View style={{ height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tc.border }}>
            <Text className="text-foreground" style={{ fontSize: 16, fontWeight: "700" }}>Comments</Text>
            <View style={{ position: "absolute", right: 12 }}>
              <View className="items-center justify-center" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: tc.foreground + "12" }}>
                {shareLink ? <ShareButton link={shareLink} title={shareTitle ?? "Kingdom Seed"} size={20} color={tc.foreground} /> : null}
              </View>
            </View>
          </View>

          {/* Comments list */}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, gap: 20 }} showsVerticalScrollIndicator={false}>
            {comments.length === 0 ? (
              <View style={{ paddingVertical: 48, alignItems: "center", gap: 6 }}>
                <AppIcon name="comment" size={34} color={tc.muted} />
                <Text className="text-muted" style={{ fontSize: 14 }}>No comments yet.</Text>
                <Text className="text-muted" style={{ fontSize: 13 }}>Start the conversation.</Text>
              </View>
            ) : (
              comments.map((c) => <CommentRow key={c.id} c={c} />)
            )}
          </ScrollView>

          {/* Emoji quick-reactions */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tc.border }}>
            {EMOJI_ROW.map((e) => (
              <Pressable key={e} hitSlop={6} onPress={() => { setText((t) => t + e); inputRef.current?.focus(); }} accessibilityRole="button" accessibilityLabel={`React ${e}`}>
                <Text style={{ fontSize: 26 }}>{e}</Text>
              </Pressable>
            ))}
          </View>

          {/* Composer */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingTop: 4, paddingBottom: Math.max(insets.bottom, 12) }}>
            <Avatar author={me} size={40} />
            <View className="flex-1 flex-row items-center" style={{ backgroundColor: tc.foreground + "0d", borderWidth: 1, borderColor: tc.border, borderRadius: 24, paddingLeft: 18, paddingRight: 10, minHeight: 48, gap: 8 }}>
              <TextInput
                ref={inputRef}
                style={{ flex: 1, color: tc.foreground, fontSize: 15, paddingVertical: 12 }}
                placeholder="What do you think of this?"
                placeholderTextColor={tc.muted}
                value={text}
                onChangeText={setText}
                onSubmitEditing={submit}
                returnKeyType="send"
                multiline
              />
              {text.trim() ? (
                <Pressable hitSlop={6} onPress={submit} accessibilityRole="button" accessibilityLabel="Post comment">
                  <Text style={{ color: colors.brand.bright, fontWeight: "700", fontSize: 15 }}>Post</Text>
                </Pressable>
              ) : (
                <View style={{ borderWidth: 1.5, borderColor: tc.muted, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }}>
                  <Text style={{ color: tc.muted, fontWeight: "800", fontSize: 11, letterSpacing: 0.5 }}>GIF</Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** One top-level comment: avatar / name + time / text / Reply, with a heart +
 *  like count on the right, and expandable replies. */
function CommentRow({ c }: { c: Comment }) {
  const tc = useThemeColors();
  const [liked, setLiked] = useState(false);
  const [showReplies, setShowReplies] = useState(false);
  const replies = c.replies ?? [];
  const likeN = (c.likes ?? 0) + (liked ? 1 : 0);

  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <Avatar author={c.author} size={40} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text className="text-foreground" style={{ fontWeight: "600", fontSize: 14 }}>{c.author.handle}</Text>
          <Text className="text-muted" style={{ fontSize: 12 }}>{c.time}</Text>
        </View>
        <Text className="text-foreground" style={{ fontSize: 14, lineHeight: 19, marginTop: 2 }}>{c.text}</Text>
        <Pressable hitSlop={4} style={{ marginTop: 6, alignSelf: "flex-start" }} accessibilityRole="button" accessibilityLabel="Reply">
          <Text className="text-muted" style={{ fontSize: 12, fontWeight: "600" }}>Reply</Text>
        </Pressable>

        {replies.length ? (
          <Pressable onPress={() => setShowReplies((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 }} accessibilityRole="button">
            <View style={{ width: 24, height: 1, backgroundColor: tc.border }} />
            <Text className="text-muted" style={{ fontSize: 12, fontWeight: "600" }}>
              {showReplies ? "Hide replies" : `View ${replies.length} ${replies.length === 1 ? "reply" : "more replies"}`}
            </Text>
          </Pressable>
        ) : null}

        {showReplies ? (
          <View style={{ gap: 14, marginTop: 14 }}>
            {replies.map((r) => (
              <View key={r.id} style={{ flexDirection: "row", gap: 10 }}>
                <Avatar author={r.author} size={30} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text className="text-foreground" style={{ fontWeight: "600", fontSize: 13 }}>{r.author.handle}</Text>
                    <Text className="text-muted" style={{ fontSize: 11 }}>{r.time}</Text>
                  </View>
                  <Text className="text-foreground" style={{ fontSize: 13, lineHeight: 18, marginTop: 2 }}>{r.text}</Text>
                </View>
                {r.likes ? (
                  <View style={{ alignItems: "center", gap: 2, width: 26 }}>
                    <AppIcon name="heart" size={13} color={tc.muted} />
                    <Text className="text-muted" style={{ fontSize: 10 }}>{r.likes}</Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* Right: heart + like count */}
      <Pressable onPress={() => setLiked((v) => !v)} hitSlop={6} style={{ alignItems: "center", gap: 3, width: 28, paddingTop: 2 }} accessibilityRole="button" accessibilityLabel="Like comment">
        <AppIcon name="heart" size={16} color={liked ? colors.danger : tc.muted} filled={liked} />
        {likeN > 0 ? <Text className="text-muted" style={{ fontSize: 11 }}>{likeN}</Text> : null}
      </Pressable>
    </View>
  );
}
