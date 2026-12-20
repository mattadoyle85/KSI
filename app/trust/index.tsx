/**
 * Trust Center — what the verified badge means, where a gift actually goes (a
 * worked example), how moderation works, and the community standards, with a
 * way to report a concern. Plain, honest copy in the app's own style.
 */
import { View, Text, Pressable, ScrollView, Linking } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown } from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

const TRUST_EMAIL = "trust@kingdomseedinternational.org";

function SectionTitle({ children }: { children: string }) {
  return <Text className="font-display text-2xl text-foreground px-5 pt-8 pb-2">{children}</Text>;
}

function Point({ icon, title, body, auto }: { icon: IconName; title: string; body: string; auto?: "auto" | "person" }) {
  const tc = useThemeColors();
  return (
    <View className="flex-row gap-3 bg-foreground/5 border border-border rounded-2xl p-4 mx-5 mb-2.5">
      <View className="w-9 h-9 rounded-full items-center justify-center" style={{ backgroundColor: colors.verified + "22" }}>
        <AppIcon name={icon} size={20} color={colors.verified} />
      </View>
      <View className="flex-1">
        <View className="flex-row items-center gap-2 mb-0.5 flex-wrap">
          <Text className="text-foreground font-semibold text-[15px]">{title}</Text>
          {auto ? (
            <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: auto === "auto" ? colors.brand.bright + "22" : colors.verified + "22" }}>
              <Text className="text-[10px] font-bold" style={{ color: auto === "auto" ? colors.brand.bright : colors.verified }}>
                {auto === "auto" ? "AUTOMATIC" : "NEVER AUTOMATIC"}
              </Text>
            </View>
          ) : null}
        </View>
        <Text className="text-muted text-[13px] leading-5">{body}</Text>
      </View>
    </View>
  );
}

function GiftRow({ label, value, strong, accent }: { label: string; value: string; strong?: boolean; accent?: boolean }) {
  const tc = useThemeColors();
  return (
    <View className="flex-row items-center justify-between py-2.5 border-b border-border">
      <Text className="text-[14px]" style={{ color: strong ? tc.foreground : tc.muted, fontWeight: strong ? "700" : "400" }}>{label}</Text>
      <Text className="text-[15px]" style={{ color: accent ? colors.brand.bright : tc.foreground, fontWeight: strong ? "800" : "600" }}>{value}</Text>
    </View>
  );
}

export default function TrustScreen() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const open = (url: string) => Linking.openURL(url).catch(() => {});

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
        <Text className="font-display text-2xl text-foreground">Trust Center</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        {/* Hero — centre the badge + intro explicitly (items-center from the
            className isn't reliably applied to Animated.View on web, which left
            the hero badge and intro flush-left while the title looked centred). */}
        <Animated.View entering={FadeInDown.duration(400)} className="px-6 pt-6 pb-1" style={{ alignItems: "center" }}>
          <View className="w-16 h-16 rounded-2xl items-center justify-center mb-3" style={{ backgroundColor: colors.verified + "1f" }}>
            <VerifiedBadge size={34} />
          </View>
          <Text className="font-display text-3xl text-foreground text-center">Every badge is earned</Text>
          <Text className="text-muted text-center text-[14px] leading-5 mt-2 max-w-[340px]">
            The verified badge isn't decoration. It means a real person checked the organisation, its documents and its campaigns before you ever saw it.
          </Text>
        </Animated.View>

        {/* What the verified badge means */}
        <SectionTitle>What the verified badge means</SectionTitle>
        <Point icon="shield" title="Sanctions screening" auto="auto" body="Every organisation is checked automatically against international sanctions and watchlists." />
        <Point icon="profile" title="Approved by a person" auto="person" body="A real reviewer reads the application and registration documents and approves the organisation by hand. Nothing is listed on a computer's say-so alone." />
        <Point icon="check" title="Verification gates the things that matter" body="Only verified organisations can raise money, go live and receive payouts. The badge is the gate, not a label." />

        {/* Where your gift goes */}
        <SectionTitle>Where your gift goes</SectionTitle>
        <Text className="text-muted text-[13px] leading-5 px-5 pb-1">A worked example of a $25 gift when you don't cover fees:</Text>
        <View className="bg-foreground/5 border border-border rounded-2xl px-4 py-1 mx-5">
          <GiftRow label="Your gift" value="$25.00" strong />
          <GiftRow label="Card processing (2.9% + 30¢)" value="−$1.03" />
          <GiftRow label="KSI platform fee (1%)" value="−$0.25" />
          <GiftRow label="Charity receives" value="≈ $23.72" strong accent />
        </View>
        <Text className="text-muted text-[13px] leading-5 px-5 pt-3">
          KSI keeps a 1% platform fee to run the platform; the rest of the deduction is the card processor's fee. If you tick “Cover processing fees” at checkout, the charity receives your full gift minus KSI's 1%.
        </Text>

        {/* How moderation works */}
        <SectionTitle>How moderation works</SectionTitle>
        <Point icon="eye" title="Automated screening at publish" body="Posts and clips are screened automatically the moment they're published, before they spread." />
        <Point icon="live" title="A kill switch on every live stream" body="Every broadcast can be cut instantly. A moderator can end a stream the second something crosses the line." />
        <Point icon="play" title="Video is checked before anyone sees it" body="Uploaded video is reviewed before it's shown, so what reaches the feed has already been looked at." />

        {/* Community standards */}
        <SectionTitle>Community standards</SectionTitle>
        <View className="bg-foreground/5 border border-border rounded-2xl p-4 mx-5">
          <Text className="text-muted text-[13px] leading-6">
            KSI is for sharing the work of the gospel and the needs of the field — honestly and kindly. No fraud or misrepresentation, no harassment or hate, no exploitation of children, and no content that puts anyone at risk. Give and raise in good faith. Organisations and campaigns that break this lose their badge and their access.
          </Text>
        </View>

        {/* Report a concern */}
        <Pressable
          onPress={() => open(`mailto:${TRUST_EMAIL}?subject=${encodeURIComponent("Report a concern")}`)}
          className="flex-row items-center justify-center gap-2 mx-5 mt-6 rounded-full py-3.5 border"
          style={{ borderColor: tc.border }}
          accessibilityRole="button"
          accessibilityLabel="Report a concern"
        >
          <AppIcon name="flag" size={18} color={colors.danger} />
          <Text className="font-semibold text-base" style={{ color: colors.danger }}>Report a concern</Text>
        </Pressable>
        <Text className="text-muted text-[12px] text-center px-6 pt-3">
          Something wrong with an organisation, campaign or stream? Email {TRUST_EMAIL} and a person will look into it.
        </Text>
      </ScrollView>
    </View>
  );
}
