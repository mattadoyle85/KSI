/**
 * New message — pick someone to message. Lists people (existing chats first,
 * then suggestions); tapping opens their thread, creating an empty conversation
 * in the store if there isn't one yet. Replaces itself so back returns to the
 * inbox, not here.
 */
import { useMemo, useState } from "react";
import { View, Text, Pressable, FlatList, TextInput } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { env } from "@/lib/env";
import { CONVERSATIONS } from "@/features/messages/sample";
import { useUserSearch, startConversation } from "@/features/messages/useMessages";
import type { Author } from "@/features/feed/types";

const SUGGESTED: Author[] = [
  { id: "u11", name: "Ruth A.", handle: "ruth_a" },
  { id: "u12", name: "Daniel Okafor", handle: "danielo" },
  { id: "u13", name: "River Church", handle: "riverchurch", verified: true },
  { id: "u14", name: "Esther N.", handle: "esthern" },
  { id: "u15", name: "Mary A.", handle: "marya" },
];

export default function NewMessage() {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");

  // Backend: live user search. Demo: existing partners + suggestions, de-duped.
  const backendResults = useUserSearch(query);
  const demoPeople = useMemo(() => {
    const seen = new Set<string>();
    const all: Author[] = [];
    for (const c of CONVERSATIONS) if (!seen.has(c.user.id)) { seen.add(c.user.id); all.push(c.user); }
    for (const p of SUGGESTED) if (!seen.has(p.id)) { seen.add(p.id); all.push(p); }
    const q = query.trim().toLowerCase();
    return q ? all.filter((p) => p.name.toLowerCase().includes(q) || p.handle.includes(q)) : all;
  }, [query]);
  const people = env.hasBackend ? backendResults : demoPeople;
  const hasQuery = query.trim().length > 0;

  const open = async (person: Author) => {
    if (env.hasBackend) {
      try {
        router.replace(`/messages/${await startConversation(person.id)}`);
      } catch {
        // Couldn't start the conversation — stay put so they can retry.
      }
      return;
    }
    const existing = CONVERSATIONS.find((c) => c.user.id === person.id);
    if (existing) return router.replace(`/messages/${existing.id}`);
    const id = `d${Date.now()}`;
    CONVERSATIONS.unshift({ id, user: person, messages: [] });
    router.replace(`/messages/${id}`);
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-2 px-3 h-12 border-b border-border">
        <Pressable hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace("/messages"))} className="p-1" accessibilityRole="button" accessibilityLabel="Close">
          <AppIcon name="close" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="flex-1 font-semibold text-base text-foreground">New message</Text>
      </View>

      <View className="px-4 pt-2 pb-1">
        <View className="flex-row items-center gap-2 rounded-xl px-3 h-10" style={{ backgroundColor: tc.foreground + "12" }}>
          <AppIcon name="search" size={16} color={tc.muted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor={tc.muted} style={{ flex: 1, color: tc.foreground, fontSize: 15 }} autoFocus keyboardAppearance={scheme} />
        </View>
      </View>

      {(!env.hasBackend || hasQuery) && (
        <Text className="px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted">
          {env.hasBackend ? "Results" : "Suggested"}
        </Text>
      )}
      <FlatList
        data={people}
        keyExtractor={(p) => p.id}
        renderItem={({ item: p }) => (
          <Pressable className="flex-row items-center gap-3 px-4 py-2.5 active:opacity-70" onPress={() => open(p)}>
            <Avatar author={p} size={48} ring="none" />
            <View className="flex-1">
              <View className="flex-row items-center gap-1">
                <Text style={{ color: tc.foreground, fontSize: 15, fontWeight: "600" }}>{p.name}</Text>
                {p.verified ? <VerifiedBadge size={13} /> : null}
              </View>
              <Text style={{ color: tc.muted, fontSize: 13 }}>{p.handle}</Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text className="text-muted text-center mt-12">
            {env.hasBackend && !hasQuery ? "Search for people to message." : `No one matches “${query}”.`}
          </Text>
        }
      />
    </View>
  );
}
