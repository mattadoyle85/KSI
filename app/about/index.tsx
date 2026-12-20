/**
 * About KSI — who Kingdom Seed International is, the headline totals so far, a
 * verse of the day, recent posts from the field, what KSI does and how it
 * checks the organisations it lists. Links through to the Trust Center. Built
 * in the app's own style (glass cards, Roslindale display face, elio accents).
 */
import { useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView, Linking } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { KsIcon } from "@/components/KsLogo";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { compact } from "@/lib/format";
import { api } from "@/lib/api";
import { appVersion } from "@/lib/appVersion";
import { useStats } from "@/features/stats/useStats";

const TRUST_EMAIL = "trust@kingdomseedinternational.org";
const WEBSITE = "https://kingdomseedinternational.org";

function SectionTitle({ children }: { children: string }) {
  return <Text className="font-display text-2xl text-foreground px-5 pt-8 pb-3">{children}</Text>;
}

function StatTile({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <View className="w-1/3 p-1.5">
      <View className="bg-foreground/5 border border-border rounded-2xl py-4 px-2 items-center">
        <Text className="font-display text-2xl" style={{ color: accent ? colors.brand.bright : undefined }} numberOfLines={1}>
          {value}
        </Text>
        <Text className="text-[11px] text-muted text-center mt-0.5" numberOfLines={2}>{label}</Text>
      </View>
    </View>
  );
}

function InfoCard({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  const tc = useThemeColors();
  return (
    <View className="flex-row gap-3 bg-foreground/5 border border-border rounded-2xl p-4 mx-5 mb-2.5">
      <View className="w-9 h-9 rounded-full items-center justify-center" style={{ backgroundColor: colors.brand.bright + "1f" }}>
        <AppIcon name={icon} size={20} color={colors.brand.bright} />
      </View>
      <View className="flex-1">
        <Text className="text-foreground font-semibold text-[15px] mb-0.5">{title}</Text>
        <Text className="text-muted text-[13px] leading-5">{body}</Text>
      </View>
    </View>
  );
}

type FieldPost = { id: string; imageUrl?: string; thumbnailUrl?: string; caption?: string; author?: { name?: string } };

export default function AboutScreen() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { stats } = useStats();
  const [field, setField] = useState<FieldPost[]>([]);

  useEffect(() => {
    let alive = true;
    // Recent posts "from the field". Explore returns recent public posts with
    // media; degrade silently to nothing if it isn't reachable.
    api
      .get<{ items: FieldPost[] }>("/explore")
      .then((r) => {
        if (alive) setField((r.items ?? []).filter((p) => p.imageUrl || p.thumbnailUrl).slice(0, 6));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const open = (url: string) => Linking.openURL(url).catch(() => {});
  const num = (v: number | undefined) => (v === undefined || stats === null ? "—" : compact(v));
  const raised = stats === null ? "—" : "$" + compact(stats.raisedCents / 100);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12 gap-1">
        <Pressable
          hitSlop={8}
          className="w-9 h-9 items-center justify-center"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">About</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        {/* Crown header — centre the logo + tagline explicitly. `items-center`
            from the className isn't reliably applied to Animated.View on web, so
            RN's default alignItems:stretch left the fixed-width logo and the
            max-width tagline flush-left while the full-width title looked centred. */}
        <Animated.View entering={FadeInDown.duration(400)} className="px-6 pt-6 pb-2" style={{ alignItems: "center" }}>
          <View className="w-16 h-16 rounded-2xl items-center justify-center mb-3" style={{ backgroundColor: colors.warm.periwinkle + "22" }}>
            <KsIcon height={40} color={colors.warm.periwinkle} />
          </View>
          <Text className="font-display text-3xl text-foreground text-center">Kingdom Seed International</Text>
          <Text className="text-muted text-center text-[14px] leading-5 mt-2 max-w-[340px]">
            A home for missions and relief — where every gift is seen, every organisation is checked, and hope streams live.
          </Text>
        </Animated.View>

        {/* Verse of the day */}
        <View className="mx-5 mt-4 rounded-2xl overflow-hidden border border-border" style={{ backgroundColor: colors.warm.aubergine }}>
          <View className="p-5">
            <Text className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: colors.warm.periwinkle }}>
              Verse of the day
            </Text>
            <Text className="font-serif text-[17px] leading-7 mt-2" style={{ color: colors.warm.cream }}>
              “Also I heard the voice of the Lord, saying, Whom shall I send, and who will go for us? Then said I, Here am I; send me.”
            </Text>
            <Text className="text-[13px] mt-3" style={{ color: colors.warm.periwinkle }}>Isaiah 6:8 · KJV</Text>
          </View>
        </View>

        {/* KSI so far */}
        <SectionTitle>KSI so far</SectionTitle>
        <View className="flex-row flex-wrap px-3.5">
          <StatTile value={raised} label="raised" accent />
          <StatTile value={num(stats?.gifts)} label="gifts" />
          <StatTile value={num(stats?.donors)} label="donors" />
          <StatTile value={num(stats?.verifiedOrganisations)} label="verified organisations" />
          <StatTile value={num(stats?.countries)} label="countries" />
          <StatTile value={num(stats?.campaigns)} label="campaigns" />
          <StatTile value={num(stats?.liveBroadcasts)} label="live broadcasts" />
          <StatTile value={num(stats?.postsShared)} label="posts shared" />
          <StatTile value={stats === null ? "—" : String(stats.liveNow)} label="live now" accent={!!stats?.liveNow} />
        </View>

        {/* From the field */}
        {field.length ? (
          <>
            <SectionTitle>From the field</SectionTitle>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
              {field.map((p) => (
                <Pressable key={p.id} onPress={() => router.push(`/p/${p.id}`)} style={{ width: 150 }}>
                  <View className="rounded-2xl overflow-hidden border border-border" style={{ aspectRatio: 1, backgroundColor: tc.foreground + "10" }}>
                    <Image source={{ uri: p.thumbnailUrl ?? p.imageUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                  </View>
                  {p.caption ? <Text className="text-[12px] text-muted mt-1.5" numberOfLines={2}>{p.caption}</Text> : null}
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        {/* What KSI does */}
        <SectionTitle>What KSI does</SectionTitle>
        <InfoCard icon="give" title="Giving that goes the distance" body="Give to vetted campaigns and see the total move in real time — in-app, through Stripe, with the option to cover fees so the full gift lands." />
        <InfoCard icon="live" title="Hope, streaming live" body="Ministries broadcast straight from the field. Watch, give in the moment, and your gift shows up live in the room." />
        <InfoCard icon="globe" title="A verified community" body="Follow the people and organisations doing the work, share what God is doing, and find causes close to your heart." />

        {/* How KSI checks organisations */}
        <SectionTitle>How KSI checks organisations</SectionTitle>
        <InfoCard icon="profile" title="A person approves every organisation" body="No charity goes live automatically. A real reviewer reads the application and the registration documents before it's ever listed." />
        <InfoCard icon="shield" title="Screened against sanctions lists" body="Every organisation is checked against international sanctions and watchlists before approval." />
        <InfoCard icon="check" title="Every campaign is reviewed" body="Campaigns are read before they can raise, so what you give to is what it says it is." />
        <InfoCard icon="give" title="Money-out is checked" body="Payouts to charities are reviewed and reconciled — the flow of funds is watched end to end." />

        <Pressable
          onPress={() => router.push("/trust" as never)}
          className="flex-row items-center justify-center gap-2 mx-5 mt-4 rounded-full py-3.5"
          style={{ backgroundColor: colors.brand.bright }}
          accessibilityRole="button"
          accessibilityLabel="Open the Trust Center"
        >
          <AppIcon name="shield" size={18} color={colors.brand.deep} />
          <Text className="font-bold text-base" style={{ color: colors.brand.deep }}>Visit the Trust Center</Text>
        </Pressable>

        {/* Footer */}
        <View className="px-5 pt-8 pb-2 gap-3">
          <View className="flex-row flex-wrap gap-x-5 gap-y-2">
            <Pressable onPress={() => open(WEBSITE + "/privacy")}><Text className="text-[14px]" style={{ color: tc.link }}>Privacy</Text></Pressable>
            <Pressable onPress={() => open(WEBSITE + "/terms")}><Text className="text-[14px]" style={{ color: tc.link }}>Terms</Text></Pressable>
            <Pressable onPress={() => open(`mailto:${TRUST_EMAIL}`)}><Text className="text-[14px]" style={{ color: tc.link }}>{TRUST_EMAIL}</Text></Pressable>
            <Pressable onPress={() => open(WEBSITE)}><Text className="text-[14px]" style={{ color: tc.link }}>kingdomseedinternational.org</Text></Pressable>
          </View>
          <Text className="text-[12px] text-muted">
            Kingdom Seed International · v{appVersion}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
