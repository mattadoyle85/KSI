/**
 * Direct messages inbox — the list of conversations, Instagram-style. Tap a row
 * to open the thread. Search filters by name/handle. Data is the in-memory
 * sample store for now (see src/features/messages).
 */
import { useMemo, useState } from "react";
import { View, Text, Pressable, FlatList, TextInput } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { useAuth } from "@/lib/auth";
import { useInbox } from "@/features/messages/useMessages";
import type { Conversation } from "@/features/messages/sample";

export default function Inbox() {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const handle = (user?.name ?? "you").toLowerCase().replace(/\s+/g, "");
  const conversations = useInbox();
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? conversations.filter((c) => c.user.name.toLowerCase().includes(q) || c.user.handle.includes(q)) : conversations;
  }, [query, conversations]);

  const renderRow = ({ item: c }: { item: Conversation }) => {
    const last = c.messages[c.messages.length - 1];
    const preview = last ? `${last.from === "me" ? "You: " : ""}${last.text}` : "";
    return (
      <Pressable className="flex-row items-center gap-3 px-4 py-2.5 active:opacity-70" onPress={() => router.push(`/messages/${c.id}`)}>
        <View>
          <Avatar author={c.user} size={56} ring="none" />
          {c.online ? (
            <View style={{ position: "absolute", right: 1, bottom: 1, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.brand.bright, borderWidth: 2.5, borderColor: tc.background }} />
          ) : null}
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-1">
            <Text style={{ color: tc.foreground, fontSize: 15, fontWeight: c.unread ? "700" : "600" }} numberOfLines={1}>{c.user.name}</Text>
            {c.user.verified ? <VerifiedBadge size={13} /> : null}
          </View>
          <Text style={{ color: c.unread ? tc.foreground : tc.muted, fontSize: 13.5, fontWeight: c.unread ? "600" : "400" }} numberOfLines={1}>
            {preview}{last ? `  ·  ${last.time}` : ""}
          </Text>
        </View>
        {c.unread ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.brand.bright }} /> : null}
      </Pressable>
    );
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center gap-2 px-3 h-12">
        <Pressable hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))} className="p-1" accessibilityRole="button" accessibilityLabel="Back">
          <AppIcon name="back" size={26} color={tc.foreground} />
        </Pressable>
        <Text className="flex-1 font-semibold text-lg text-foreground" numberOfLines={1}>{handle}</Text>
        <Pressable hitSlop={8} onPress={() => router.push("/messages/new")} className="p-1" accessibilityLabel="New message">
          <AppIcon name="create" size={24} color={tc.foreground} />
        </Pressable>
      </View>

      {/* Search */}
      <View className="px-4 pt-1 pb-2">
        <View className="flex-row items-center gap-2 rounded-xl px-3 h-10" style={{ backgroundColor: tc.foreground + "12" }}>
          <AppIcon name="search" size={16} color={tc.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search"
            placeholderTextColor={tc.muted}
            style={{ flex: 1, color: tc.foreground, fontSize: 15 }}
            keyboardAppearance={scheme}
          />
        </View>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        renderItem={renderRow}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        ListEmptyComponent={<Text className="text-muted text-center mt-16">No messages yet.</Text>}
      />
    </View>
  );
}
