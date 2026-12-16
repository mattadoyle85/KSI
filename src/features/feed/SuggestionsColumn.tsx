/**
 * Right-hand column shown next to the feed on wide web (Instagram-style): the
 * current account and footer links. The scripted assistant and the suggested
 * accounts are sample content, so only a no-backend build shows them.
 */
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { useFollow } from "@/features/social/useFollow";
import { useThemeColors } from "@/theme/useTheme";


const SUGGESTED = [
  { id: "u_grace", name: "Grace Okafor", handle: "grace", sub: "Followed by river" },
  { id: "u_hope", name: "Hope Mission", handle: "hope", sub: "Suggested for you" },
  { id: "u_samuel", name: "Samuel Adeyemi", handle: "samuel", sub: "Followed by joy + 2 more" },
  { id: "u_joy", name: "Joy Waters", handle: "joy", sub: "New to Kingdom Seed" },
  { id: "u_river", name: "Living River Church", handle: "river", sub: "Suggested for you" },
];

function SuggestionRow({ s }: { s: (typeof SUGGESTED)[number] }) {
  const { following, toggle } = useFollow(s.id);
  const tc = useThemeColors();
  return (
    <View className="flex-row items-center gap-3 py-2">
      <Pressable className="flex-row items-center gap-3 flex-1" onPress={() => router.push(`/u/${s.id}`)}>
        <Avatar author={{ id: s.id, name: s.name, handle: s.handle }} size={44} />
        <View className="flex-1">
          <Text className="font-semibold text-sm text-foreground" numberOfLines={1}>{s.handle}</Text>
          <Text className="text-xs text-muted" numberOfLines={1}>{s.sub}</Text>
        </View>
      </Pressable>
      <Pressable hitSlop={6} onPress={toggle}>
        <Text style={{ color: following ? tc.muted : tc.link, fontWeight: "700", fontSize: 12 }}>
          {following ? "Following" : "Follow"}
        </Text>
      </Pressable>
    </View>
  );
}

export function SuggestionsColumn() {
  const { user } = useAuth();
  const tc = useThemeColors();
  const handle = (user?.name ?? "demo").toLowerCase().replace(/\s+/g, "");
  return (
    <View style={{ paddingTop: 24 }}>
      {/* Ask the assistant */}
      {env.sampleContent ? <Pressable
        onPress={() => router.push("/assistant")}
        className="flex-row items-center gap-3 mb-5 rounded-2xl border border-border p-3"
      >
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brand.bright, alignItems: "center", justifyContent: "center" }}>
          <AppIcon name="sparkles" size={20} color={colors.brand.deep} filled />
        </View>
        <View className="flex-1">
          <Text className="font-semibold text-sm text-foreground">Kingdom Seed Assistant</Text>
          <Text className="text-xs text-muted" numberOfLines={1}>Find a cause, or ask about giving</Text>
        </View>
        <AppIcon name="chevron" size={18} color={tc.muted} />
      </Pressable> : null}

      {/* Current account */}
      <View className="flex-row items-center gap-3 mb-5">
        <Avatar author={{ id: user?.id ?? "demo", name: user?.name ?? "Demo User", handle }} size={52} />
        <View className="flex-1">
          <Text className="font-semibold text-sm text-foreground" numberOfLines={1}>{handle}</Text>
          <Text className="text-xs text-muted" numberOfLines={1}>{user?.name ?? "Demo User"}</Text>
        </View>
        <Text style={{ color: tc.link, fontWeight: "700", fontSize: 12 }}>Switch</Text>
      </View>

      {/* Suggestions */}
      {env.sampleContent ? <>
      <View className="flex-row items-center justify-between mb-1">
        <Text className="text-sm font-semibold text-muted">Suggested for you</Text>
        <Text className="text-xs font-semibold text-foreground">See all</Text>
      </View>
      {SUGGESTED.map((s) => (
        <SuggestionRow key={s.id} s={s} />
      ))}
      </> : null}

      {/* Footer */}
      <Text className="text-xs text-muted mt-6 leading-5">
        About · Help · Press · API · Jobs · Privacy · Terms · Locations · Language
      </Text>
      <Text className="text-[11px] text-muted mt-3 uppercase">© 2026 Kingdom Seed</Text>
    </View>
  );
}
