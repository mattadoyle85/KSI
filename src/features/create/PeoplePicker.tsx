/**
 * People-picker for the create-post composer — the real replacement for the old
 * free-text "@name" tag field. Searches users as you type (debounced, >= 2
 * chars, via useUserSearch), shows matches with avatar + name + @handle +
 * verified badge, and lets you tap to add. Selected people show as removable
 * chips — the same pill look the old tag chips used. The parent stores the
 * selected users as `{ id, name, handle, avatarUrl }`; their ids are sent to the
 * backend as `taggedUserIds`.
 */
import { useState } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { useUserSearch, type SearchUser } from "./useUserSearch";

/** A person the author has chosen to tag. `id` is sent; the rest renders the chip. */
export type TaggedUser = {
  id: string;
  name: string;
  handle: string;
  avatarUrl?: string;
};

export function PeoplePicker({
  selected,
  onChange,
}: {
  selected: TaggedUser[];
  onChange: (next: TaggedUser[]) => void;
}) {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { results, loading } = useUserSearch(query);

  const add = (u: SearchUser) => {
    if (!selected.some((s) => s.id === u.id)) {
      onChange([...selected, { id: u.id, name: u.name, handle: u.handle, avatarUrl: u.avatarUrl }]);
    }
    setQuery("");
  };
  const remove = (id: string) => onChange(selected.filter((s) => s.id !== id));

  // Hide already-selected people from the results list.
  const visible = results.filter((r) => !selected.some((s) => s.id === r.id));

  return (
    <View className="border-t border-b border-border py-4 gap-3">
      <Pressable className="flex-row items-center gap-3" onPress={() => setOpen((v) => !v)}>
        <AppIcon name="profile" size={22} color={tc.foreground} />
        <View className="flex-1">
          <Text className="font-semibold text-foreground">Tag people</Text>
          <Text className="text-sm text-muted">
            {selected.length ? `${selected.length} tagged` : "Search people to tag in this post"}
          </Text>
        </View>
        <AppIcon name="chevron" size={18} color={tc.muted} />
      </Pressable>

      {selected.length ? (
        <View className="flex-row flex-wrap gap-2">
          {selected.map((u) => (
            <View
              key={u.id}
              className="flex-row items-center gap-1.5 rounded-full bg-foreground/10 pl-1.5 pr-2 py-1"
            >
              <Avatar author={{ id: u.id, name: u.name, handle: u.handle, avatarUrl: u.avatarUrl }} size={22} />
              <Text className="text-sm text-foreground">@{u.handle}</Text>
              <Pressable
                hitSlop={6}
                onPress={() => remove(u.id)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${u.name}`}
              >
                <AppIcon name="close" size={14} color={tc.muted} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {open ? (
        <View className="gap-2">
          <View className="flex-row items-center rounded-full border border-border px-3">
            <AppIcon name="search" size={16} color={tc.muted} />
            <TextInput
              className="flex-1 text-[15px] text-foreground py-2 pl-2"
              placeholder="Search by name or handle"
              placeholderTextColor={tc.muted}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              keyboardAppearance={scheme}
            />
            {loading ? <ActivityIndicator size="small" color={tc.muted} /> : null}
          </View>

          {query.trim().length >= 2 && !loading && visible.length === 0 ? (
            <Text className="text-sm text-muted px-1 py-1">No people found</Text>
          ) : null}

          {visible.length ? (
            <View className="rounded-2xl overflow-hidden border border-border">
              {visible.map((u, i) => (
                <Pressable
                  key={u.id}
                  onPress={() => add(u)}
                  accessibilityRole="button"
                  accessibilityLabel={`Tag ${u.name}`}
                  className="flex-row items-center gap-3 px-3 py-2.5"
                  style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: tc.border }}
                >
                  <Avatar author={{ id: u.id, name: u.name, handle: u.handle, avatarUrl: u.avatarUrl }} size={38} />
                  <View className="flex-1">
                    <View className="flex-row items-center gap-1">
                      <Text className="font-semibold text-foreground" numberOfLines={1}>
                        {u.name}
                      </Text>
                      {u.verified ? <VerifiedBadge size={14} /> : null}
                    </View>
                    <Text className="text-sm text-muted" numberOfLines={1}>
                      @{u.handle}
                    </Text>
                  </View>
                  <AppIcon name="create" size={20} color={colors.brand.bright} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
