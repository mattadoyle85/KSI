/**
 * The filtered "your organisations" list a person sees when they're connected
 * to more than one charity. Rows match the charity rows on the Discover screen
 * (square logo Avatar, name + verified tick + subtitle); tapping one opens that
 * charity's page.
 */
import { FlatList, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { colors } from "@/theme/colors";
import type { MemberCharity } from "./memberships";

function roleLabel(role: MemberCharity["role"]): string {
  if (role === "owner") return "You own this organisation";
  if (role === "admin") return "You help run this organisation";
  return "You support this organisation";
}

export function MyCharityList({
  charities,
  contentBottomInset = 0,
}: {
  charities: MemberCharity[];
  contentBottomInset?: number;
}) {
  return (
    <FlatList
      data={charities}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 8, paddingBottom: contentBottomInset + 24 }}
      showsVerticalScrollIndicator={false}
      renderItem={({ item }) => (
        <Pressable
          className="flex-row items-center gap-3 px-4 py-3"
          accessibilityRole="button"
          onPress={() => router.push(`/charity/${item.id}`)}
        >
          <Avatar
            author={{ id: item.id, name: item.name, handle: item.id, avatarUrl: item.logoUrl ?? undefined, verified: item.verified }}
            size={48}
            shape="square"
          />
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="font-semibold text-foreground" numberOfLines={1}>{item.name}</Text>
              {item.verified ? <VerifiedBadge size={14} /> : null}
            </View>
            <Text className="text-sm text-muted" numberOfLines={1}>
              {roleLabel(item.role)}
            </Text>
          </View>
          <Pressable className="rounded-full px-5 py-2" style={{ backgroundColor: colors.brand.bright }} onPress={() => router.push(`/charity/${item.id}`)}>
            <Text className="font-bold text-sm" style={{ color: colors.brand.deep }}>View</Text>
          </Pressable>
        </Pressable>
      )}
    />
  );
}
