/**
 * Blocked accounts (Settings → Privacy → Blocked accounts). Lists the people
 * you've blocked with an Unblock action each. Reached from Settings.
 */
import { View, Text, Pressable, ScrollView, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { EmptyState } from "@/components/EmptyState";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useBlockedAccounts } from "@/features/settings/useBlockedAccounts";

export default function BlockedAccounts() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { list, loading, unblock } = useBlockedAccounts();

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-3 h-12 gap-1">
        <Pressable
          hitSlop={8}
          className="w-9 h-9 items-center justify-center"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/settings" as never))}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">Blocked accounts</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.brand.bright} style={{ marginTop: 48 }} />
      ) : list.length === 0 ? (
        <EmptyState icon="block" title="No blocked accounts" body="People you block won't be able to find your profile, posts or story. You can unblock them here anytime." />
      ) : (
        <ScrollView contentContainerStyle={{ paddingVertical: 8, paddingBottom: insets.bottom + 24 }}>
          {list.map((u) => (
            <View key={u.id} className="flex-row items-center gap-3 px-4 py-2.5">
              <Avatar author={{ id: u.id, name: u.name, handle: u.handle, avatarUrl: u.avatarUrl }} size={44} ring="none" />
              <View className="flex-1">
                <View className="flex-row items-center gap-1">
                  <Text className="text-foreground font-semibold" numberOfLines={1}>{u.name}</Text>
                  {u.verified ? <VerifiedBadge size={14} /> : null}
                </View>
                <Text className="text-sm text-muted" numberOfLines={1}>@{u.handle}</Text>
              </View>
              <Pressable
                onPress={() => unblock(u.id)}
                className="rounded-full px-4 py-2 border"
                style={{ borderColor: tc.border }}
                accessibilityRole="button"
                accessibilityLabel={`Unblock ${u.name}`}
              >
                <Text className="font-semibold text-foreground text-[13px]">Unblock</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
