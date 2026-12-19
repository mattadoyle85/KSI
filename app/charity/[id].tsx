import { View, Text, Pressable, ScrollView } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { money, colorFromId } from "@/lib/format";
import { useThemeColors } from "@/theme/useTheme";
import { useCharity } from "@/features/give/useCharities";

const VERIFIED_BLUE = "#5b7cf0";

export default function Charity() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const charityId = id ?? "";
  const insets = useSafeAreaInsets();
  const tc = useThemeColors();
  const { charity, campaigns } = useCharity(charityId);

  return (
    <View className="flex-1 bg-background">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Hero — the org's hero image, falling back to a brand-tinted first-letter banner. */}
        {charity?.heroUrl ? (
          <Image source={{ uri: charity.heroUrl }} style={{ width: "100%", height: 168 }} contentFit="cover" />
        ) : (
          <View className="items-center justify-center" style={{ height: 168, backgroundColor: colorFromId(charityId) }}>
            <Text className="font-display text-6xl text-white/90">{(charity?.name ?? "K").slice(0, 1)}</Text>
          </View>
        )}

        <View className="px-4 pb-4 gap-4">
          {/* Logo (rounded-square org mark) overlapping the hero, + name + verified. */}
          <View className="flex-row items-end gap-3" style={{ marginTop: -30 }}>
            <View style={{ backgroundColor: tc.background, borderRadius: 20, padding: 3 }}>
              <Avatar
                author={{ id: charityId, name: charity?.name ?? "Charity", handle: charityId, avatarUrl: charity?.logoUrl ?? undefined }}
                size={72}
                shape="square"
              />
            </View>
            <View className="flex-1 pb-1">
              <View className="flex-row items-center gap-1">
                <Text className="font-bold text-lg text-foreground" numberOfLines={1}>
                  {charity?.name ?? "Charity"}
                </Text>
                {charity?.verified ? <AppIcon name="verified" size={16} color={VERIFIED_BLUE} filled /> : null}
              </View>
              {charity?.country ? <Text className="text-sm text-muted">{charity.country}</Text> : null}
            </View>
          </View>

          {charity?.verified ? (
            <View className="self-start flex-row items-center gap-1.5 bg-foreground/5 border border-border px-3 py-1 rounded-full">
              <AppIcon name="verified" size={14} color={VERIFIED_BLUE} filled />
              <Text className="text-xs font-semibold text-muted">Reviewed and approved by KSI</Text>
            </View>
          ) : null}

          {/* Mission */}
          {charity?.mission ? (
            <View className="gap-2">
              <Text className="font-semibold text-foreground">Mission</Text>
              <Text className="text-[15px] leading-6 text-muted">{charity.mission}</Text>
            </View>
          ) : null}

          {/* Campaigns */}
          <Text className="font-semibold text-foreground mt-2">Campaigns</Text>
          {campaigns.length === 0 ? (
            <Text className="text-muted">No active campaigns right now.</Text>
          ) : (
            campaigns.map((c) => {
              const pct = c.goal > 0 ? Math.min(100, Math.round((c.raised / c.goal) * 100)) : 0;
              return (
                <Pressable
                  key={c.id}
                  className="bg-foreground/5 border border-border rounded-2xl p-4 gap-2"
                  onPress={() => router.push(`/campaign/${c.id}`)}
                >
                  <Text className="font-display text-lg text-foreground" numberOfLines={1}>{c.title}</Text>
                  <View className="h-1.5 rounded-full bg-border overflow-hidden mt-1">
                    <View className="h-full bg-gold" style={{ width: `${pct}%` }} />
                  </View>
                  <Text className="text-sm">
                    <Text className="font-semibold text-money">{money(c.raised, c.currency)}</Text>
                    <Text className="text-muted"> of {money(c.goal, c.currency)} · {pct}%</Text>
                  </Text>
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Back */}
      <Pressable
        className="absolute left-4 bg-black/45 rounded-full w-9 h-9 items-center justify-center"
        style={{ top: insets.top + 8 }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/search"))}
      >
        <AppIcon name="back" size={22} color="#fff" />
      </Pressable>
    </View>
  );
}
