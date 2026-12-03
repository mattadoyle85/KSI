import { useState } from "react";
import { View, Text, Pressable, FlatList, TextInput, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { compact, relativeTime } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { sampleFeed } from "@/features/feed/sampleFeed";
import { COMMENTS, EMOJI_ROW, type Comment } from "@/features/comments/sample";
import type { Author } from "@/features/feed/types";

export default function Comments() {
  const { post } = useLocalSearchParams<{ post: string }>();
  const postId = post ?? "";
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const item = sampleFeed.find((f) => f.id === postId);
  const [comments, setComments] = useState<Comment[]>(COMMENTS[postId] ?? []);
  const [text, setText] = useState("");

  const me: Author = { id: user?.id ?? "me", name: user?.name ?? "You", handle: "you" };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    setComments((cs) => [...cs, { id: `me${Date.now()}`, author: me, text: body, time: "now" }]);
    setText("");
  };

  const renderComment = ({ item: c }: { item: Comment }) => (
    <View className="flex-row gap-3 px-4 py-2.5">
      <Avatar author={c.author} size={36} />
      <View className="flex-1">
        <Text className="text-[15px] leading-5 text-text-dark">
          <Text className="font-semibold">{c.author.name} </Text>
          {c.text}
        </Text>
        <View className="flex-row gap-4 mt-1">
          <Text className="text-xs text-text-muted">{c.time}</Text>
          {c.likes ? <Text className="text-xs text-text-muted">{compact(c.likes)} likes</Text> : null}
          <Text className="text-xs text-text-muted">Reply</Text>
        </View>
      </View>
      <Pressable hitSlop={6}>
        <AppIcon name="heart" size={16} color={colors.text.muted} />
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView className="flex-1 bg-canvas-dark" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ paddingTop: insets.top }}>
      {/* Grabber + header */}
      <View className="items-center pt-2">
        <View className="w-10 h-1 rounded-full bg-white/20" />
      </View>
      <View className="flex-row items-center justify-between px-4 h-12">
        <Text className="font-semibold text-lg text-text-dark">Comments</Text>
        <Pressable hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}>
          <AppIcon name="close" size={22} color={colors.text.dark} />
        </Pressable>
      </View>

      {/* Pinned post caption */}
      {item?.caption ? (
        <View className="flex-row gap-3 px-4 py-3 border-b border-brand-100">
          <Avatar author={item.author} size={36} />
          <View className="flex-1">
            <Text className="text-[15px] leading-5 text-text-dark">
              <Text className="font-semibold">{item.author.name} </Text>
              {item.caption}
            </Text>
            <Text className="text-xs text-text-muted mt-1">{relativeTime(item.createdAt)}</Text>
          </View>
        </View>
      ) : null}

      {/* Comments */}
      <FlatList
        data={comments}
        keyExtractor={(c) => c.id}
        renderItem={renderComment}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View className="items-center justify-center py-24">
            <Text className="text-text-muted">No comments yet.</Text>
          </View>
        }
      />

      {/* Emoji quick row */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 18, alignItems: "center" }} className="border-t border-brand-100 max-h-14">
        {EMOJI_ROW.map((e) => (
          <Pressable key={e} onPress={() => setText((t) => t + e)}>
            <Text style={{ fontSize: 26 }}>{e}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Add a comment */}
      <View className="flex-row items-center gap-3 px-4 pt-2" style={{ paddingBottom: insets.bottom + 8 }}>
        <Avatar author={me} size={34} />
        <View className="flex-1 flex-row items-center bg-white/5 border border-brand-100 rounded-full px-4 h-11">
          <TextInput
            className="flex-1 text-text-dark"
            placeholder="Add a comment"
            placeholderTextColor={colors.text.muted}
            value={text}
            onChangeText={setText}
            onSubmitEditing={send}
            returnKeyType="send"
          />
          <Pressable hitSlop={6} onPress={send} disabled={!text.trim()}>
            <AppIcon name="send" size={24} color={text.trim() ? colors.brand.bright : colors.text.muted} filled />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
