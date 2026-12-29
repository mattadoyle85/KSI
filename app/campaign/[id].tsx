import { useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { money, compact, colorFromId } from "@/lib/format";
import { useCampaign } from "@/features/give/useCampaigns";
import { CampaignMissing } from "@/features/give/CampaignMissing";
import { GoalLiquid } from "@/features/give/GoalLiquid";
import { confirmReport } from "@/features/social/report";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";

/** True when the signed-in viewer may manage this campaign (admin / parent-charity owner). */
function useCanManageCampaign(campaignId: string): boolean {
  const { user } = useAuth();
  const signedIn = !!user && user.id !== "guest";
  const [canManage, setCanManage] = useState(false);

  useEffect(() => {
    let active = true;
    setCanManage(false);
    if (!env.hasBackend || !signedIn) return;
    api
      .get<{ canManage: boolean }>(`/campaigns/${campaignId}/can-manage`)
      .then((r) => { if (active) setCanManage(!!r.canManage); })
      .catch(() => { /* not allowed / unavailable: leave the button hidden */ });
    return () => { active = false; };
  }, [campaignId, signedIn]);

  return canManage;
}


export default function CampaignDetail() {
  const tc = useThemeColors();
  const { id, thanks } = useLocalSearchParams<{ id: string; thanks?: string }>();
  const campaignId = id ?? "camp";
  const insets = useSafeAreaInsets();
  const { campaign: c, loading } = useCampaign(campaignId);
  const canManage = useCanManageCampaign(campaignId);
  if (!c) return <CampaignMissing loading={loading} />;
  const pct = c.goal > 0 ? Math.min(100, Math.round((c.raised / c.goal) * 100)) : 0;

  return (
    <View className="flex-1 bg-background">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header banner — the parent charity's hero (then logo), falling back to a
            brand-tinted first-letter banner. */}
        {c.charity.heroUrl || c.charity.logoUrl ? (
          <Image
            source={{ uri: (c.charity.heroUrl || c.charity.logoUrl)! }}
            style={{ width: "100%", height: 224 }}
            contentFit="cover"
          />
        ) : (
          <View
            className="h-56 items-center justify-center"
            style={{ backgroundColor: colorFromId(c.charity.id) }}
          >
            <Text className="font-display text-7xl text-white/90">
              {c.charity.name.slice(0, 1)}
            </Text>
          </View>
        )}

        <View className="px-4 pb-4 gap-4">
          {/* Charity row — the org logo (rounded-square mark) overlaps the bottom
              of the hero, with the name beside it sitting a touch below the banner
              for breathing room. Mirrors the charity page treatment. */}
          <Pressable
            className="flex-row items-end gap-3"
            style={{ marginTop: -30 }}
            onPress={() => router.push(`/u/${c.charity.id}`)}
          >
            <View style={{ backgroundColor: tc.background, borderRadius: 20, padding: 3 }}>
              <Avatar
                author={{ id: c.charity.id, name: c.charity.name, handle: c.charity.id, avatarUrl: c.charity.logoUrl ?? undefined }}
                size={72}
                shape="square"
              />
            </View>
            <View className="flex-1 pb-1">
              <View className="flex-row items-center gap-1">
                <Text className="font-semibold text-foreground" numberOfLines={1}>
                  {c.charity.name}
                </Text>
                {c.charity.verified ? <VerifiedBadge size={18} /> : null}
              </View>
            </View>
          </Pressable>

          {thanks ? (
            <View className="flex-row items-center gap-2 bg-brand/20 border border-border rounded-2xl px-4 py-3">
              <AppIcon name="heart" size={18} color={colors.gold.DEFAULT} filled />
              <Text className="flex-1 text-foreground font-semibold">
                Thank you for your gift — it's counted below.
              </Text>
            </View>
          ) : null}

          {/* Days left pill */}
          <View className="self-start bg-foreground/5 border border-border px-3 py-1 rounded-full">
            <Text className="text-xs font-semibold tracking-wide text-muted">
              {c.daysLeft} DAYS LEFT
            </Text>
          </View>

          {/* Title */}
          <Text className="font-display text-3xl leading-9 text-foreground">{c.title}</Text>

          {/* Manage (only for a campaign admin / parent-charity owner) */}
          {canManage ? (
            <Pressable
              className="self-start flex-row items-center gap-2 border border-border rounded-full px-4 py-2"
              accessibilityRole="button"
              onPress={() => router.push(`/campaign/manage/${campaignId}`)}
            >
              <AppIcon name="create" size={16} color={colors.brand.bright} />
              <Text className="font-semibold text-accentText">Manage campaign</Text>
            </Pressable>
          ) : null}

          {/* Progress card */}
          <View className="bg-foreground/5 border border-border rounded-2xl p-4 gap-3">
            <View className="flex-row items-center gap-4">
              <View className="flex-1 gap-3">
                <Text className="text-2xl">
                  <Text className="font-display text-money">{money(c.raised, c.currency)}</Text>
                  <Text className="text-muted text-base"> raised of {money(c.goal, c.currency)} goal</Text>
                </Text>
                <View className="h-2 rounded-full bg-border overflow-hidden">
                  <View className="h-full bg-gold" style={{ width: `${pct}%` }} />
                </View>
                <View className="flex-row gap-4">
                  <Text className="text-muted">
                    <Text className="font-bold text-foreground">{compact(c.donors)}</Text> donors
                  </Text>
                  <Text className="text-muted">
                    <Text className="font-bold text-foreground">{pct}%</Text> funded
                  </Text>
                </View>
              </View>
              <GoalLiquid pct={c.goal > 0 ? c.raised / c.goal : 0} label="funded" />
            </View>
            <View className="flex-row gap-3 mt-1">
              <Pressable
                className="flex-1 bg-gold rounded-full py-3.5 flex-row items-center justify-center gap-2 active:opacity-90"
                onPress={() => router.push(`/give/${campaignId}`)}
              >
                <AppIcon name="heart" size={20} color="#0a1410" filled />
                <Text className="text-brand-deep font-bold text-base">Give</Text>
              </Pressable>
              <Pressable className="border border-border rounded-full py-3.5 px-6 flex-row items-center justify-center gap-2">
                <AppIcon name="share" size={18} color={tc.foreground} />
                <Text className="text-foreground font-semibold">Share</Text>
              </Pressable>
            </View>
          </View>

          {/* Story */}
          <View className="gap-2 mt-2">
            <Text className="font-semibold text-lg text-foreground">The story</Text>
            <Text className="text-[15px] leading-6 text-muted">{c.story}</Text>
          </View>

          {/* Report */}
          <Pressable
            className="flex-row items-center justify-center gap-2 mt-6 py-2"
            onPress={() => confirmReport("campaign", campaignId, "this campaign")}
          >
            <AppIcon name="flag" size={16} color={tc.muted} />
            <Text className="text-muted">Report this campaign</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Back button over the banner */}
      <Pressable
        className="absolute left-4 bg-black/45 rounded-full w-9 h-9 items-center justify-center"
        style={{ top: insets.top + 8 }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
      >
        <AppIcon name="back" size={22} color="#fff" />
      </Pressable>
    </View>
  );
}
