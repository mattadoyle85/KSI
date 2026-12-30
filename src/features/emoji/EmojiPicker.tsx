/**
 * Emoji picker panel — a native take on beui pro's Emoji Picker: search by name,
 * category tabs, a recents row (persisted), and tap-to-insert. Give it onSelect
 * to receive the chosen emoji; mount it under a text input (see the smile button
 * wired into the comment / live-chat / create-post composers).
 */
import { useMemo, useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, StyleSheet } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { storage } from "@/lib/storage";
import { CATEGORIES, KEYWORDS } from "./emojiData";

const RECENTS_KEY = "emoji.recents";
const DEFAULT_RECENTS = ["👍", "❤️", "😂", "🎉", "🔥", "🙏", "😍", "✅"];
const TABS = [{ id: "recent", tab: "🕘" }, ...CATEGORIES.map((c) => ({ id: c.id, tab: c.tab }))];

function loadRecents(): string[] {
  try {
    const r = storage.getString(RECENTS_KEY);
    return r ? (JSON.parse(r) as string[]) : DEFAULT_RECENTS;
  } catch {
    return DEFAULT_RECENTS;
  }
}

export function EmojiPicker({ onSelect, height = 300 }: { onSelect: (emoji: string) => void; height?: number }) {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("recent");
  const [recents, setRecents] = useState<string[]>(loadRecents);

  const pick = (e: string) => {
    onSelect(e);
    setRecents((prev) => {
      const next = [e, ...prev.filter((x) => x !== e)].slice(0, 24);
      storage.set(RECENTS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!q) return null;
    const out: string[] = [];
    for (const c of CATEGORIES) for (const e of c.emojis) {
      if (KEYWORDS[e]?.includes(q)) out.push(e);
    }
    return out;
  }, [q]);

  const grid = results ?? (cat === "recent" ? recents : CATEGORIES.find((c) => c.id === cat)?.emojis ?? []);

  return (
    <View style={{ height, borderTopWidth: StyleSheet.hairlineWidth, borderColor: tc.border, backgroundColor: tc.background }}>
      {/* Search */}
      <View className="flex-row items-center gap-2 mx-3 my-2 px-3 h-10 rounded-full bg-foreground/5">
        <AppIcon name="search" size={16} color={tc.muted} />
        <TextInput
          className="flex-1 text-foreground"
          placeholder="Search emoji"
          placeholderTextColor={tc.muted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardAppearance={scheme}
        />
      </View>

      {/* Category tabs (hidden while searching) */}
      {!q ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 44 }} contentContainerStyle={{ paddingHorizontal: 10, alignItems: "center", gap: 2 }}>
          {TABS.map((t) => {
            const active = t.id === cat;
            return (
              <Pressable
                key={t.id}
                onPress={() => setCat(t.id)}
                style={{ paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10, backgroundColor: active ? tc.foreground + "14" : "transparent" }}
              >
                <Text style={{ fontSize: 20, opacity: active ? 1 : 0.65 }}>{t.tab}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Grid */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 8, paddingBottom: 16 }}>
        {grid.length === 0 ? (
          <Text className="text-muted px-4 py-6">No emoji found</Text>
        ) : (
          grid.map((e, i) => (
            <Pressable key={e + i} onPress={() => pick(e)} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 26 }}>{e}</Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}
