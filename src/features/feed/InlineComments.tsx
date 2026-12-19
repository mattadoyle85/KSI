/**
 * Inline comment panel shown *inside* a feed card. Opening it pushes the media
 * up (the card animates the media's height; see PostCard) instead of pushing a
 * full-screen overlay — the post stays visible above. Shows a couple of recent
 * comments and a roomy composer with the commenter's avatar on the left.
 *
 * Only mounted while open, so useComments (and its backend fetch) runs just for
 * the post the viewer actually opened — never for every card in the feed.
 */
import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, TextInput } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useComments } from "@/features/comments/useComments";
import { EMOJI_ROW } from "@/features/comments/sample";
import type { Author } from "./types";

export function InlineComments({
  postId,
  me,
  commentCount,
  onViewAll,
}: {
  postId: string;
  me: Author;
  commentCount: number;
  onViewAll: () => void;
}) {
  const tc = useThemeColors();
  const { comments, send } = useComments(postId);
  const [text, setText] = useState("");
  const inputRef = useRef<TextInput>(null);

  // Subtle fade + rise as the panel appears in the freed space.
  const enter = useSharedValue(0);
  useEffect(() => {
    enter.value = withTiming(1, { duration: 220 });
  }, [enter]);
  const style = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: (1 - enter.value) * 8 }],
  }));

  const recent = comments.slice(-2);
  const total = Math.max(commentCount, comments.length);

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    send(body, me);
  };

  return (
    <Animated.View style={style} className="px-4 pt-1 pb-2 gap-3">
      {total > 0 ? (
        <Pressable onPress={onViewAll} hitSlop={4} accessibilityRole="button" accessibilityLabel={`View all ${total} comments`}>
          <Text className="text-sm text-muted">View all {total} comments</Text>
        </Pressable>
      ) : null}

      {recent.map((c) => (
        <View key={c.id} className="flex-row gap-2.5">
          <Avatar author={c.author} size={28} />
          <Text style={{ flex: 1, color: tc.foreground, fontSize: 14, lineHeight: 19 }}>
            <Text style={{ fontWeight: "600" }}>{c.author.handle} </Text>
            {c.text}
          </Text>
        </View>
      ))}

      {/* Quick emoji reactions */}
      <View className="flex-row justify-between px-1">
        {EMOJI_ROW.slice(0, 6).map((e) => (
          <Pressable key={e} hitSlop={6} onPress={() => setText((t) => t + e)} accessibilityLabel={`React ${e}`}>
            <Text style={{ fontSize: 22 }}>{e}</Text>
          </Pressable>
        ))}
      </View>

      {/* Roomy composer: commenter's avatar on the left + a tall input. */}
      <View className="flex-row items-center gap-2.5">
        <Avatar author={me} size={34} />
        <View
          className="flex-1 flex-row items-center gap-2"
          style={{ backgroundColor: tc.foreground + "0d", borderWidth: 1, borderColor: tc.border, borderRadius: 22, paddingHorizontal: 16, minHeight: 46 }}
        >
          <TextInput
            ref={inputRef}
            style={{ flex: 1, color: tc.foreground, fontSize: 15, paddingVertical: 10 }}
            placeholder="Add a comment…"
            placeholderTextColor={tc.muted}
            value={text}
            onChangeText={setText}
            onSubmitEditing={submit}
            returnKeyType="send"
            multiline
          />
          {text.trim() ? (
            <Pressable hitSlop={6} onPress={submit} accessibilityRole="button" accessibilityLabel="Post comment">
              <AppIcon name="send" size={20} color={colors.brand.bright} filled />
            </Pressable>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}
