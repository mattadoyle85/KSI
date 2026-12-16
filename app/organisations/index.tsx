import { View, Text, Pressable, ScrollView } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { PLATFORM_FEE_PERCENT } from "@/features/give/types";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

function Dot() {
  return <View className="w-1.5 h-1.5 rounded-full mt-2" style={{ backgroundColor: colors.brand.bright }} />;
}

function Bullet({ children }: { children: string }) {
  return (
    <View className="flex-row gap-3">
      <Dot />
      <Text className="flex-1 text-[15px] text-foreground">{children}</Text>
    </View>
  );
}

function Need({ children }: { children: string }) {
  return (
    <View className="flex-row gap-3">
      <AppIcon name="document" size={20} color={colors.brand.bright} />
      <Text className="flex-1 text-[15px] leading-5 text-foreground">{children}</Text>
    </View>
  );
}

function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <View className="flex-row gap-4 py-4 border-t border-border">
      <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: "rgba(52,211,153,0.12)" }}>
        <Text className="font-bold text-accentText">{n}</Text>
      </View>
      <View className="flex-1 gap-1">
        <Text className="font-semibold text-foreground">{title}</Text>
        <Text className="text-[15px] leading-5 text-muted">{body}</Text>
      </View>
    </View>
  );
}

function Heading({ children }: { children: string }) {
  return <Text className="font-semibold text-xl text-foreground mt-4">{children}</Text>;
}

export default function ForOrganisations() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-3 h-12 gap-2">
        <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}>
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">For organisations</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 12 }} showsVerticalScrollIndicator={false}>
        {/* Intro card */}
        <View className="bg-foreground/5 border border-border rounded-2xl p-5 gap-3">
          <Text className="font-display text-3xl leading-9 text-foreground">Raise money for your mission on KSI</Text>
          <Text className="text-[15px] leading-6 text-muted">
            Registered charities, churches, ministries and non-profits can apply, in the US and abroad.
            Verified organisations run campaigns, post updates from the field and go live, and donors give
            to them directly.
          </Text>
          <View className="flex-row items-center gap-3 mt-1">
            <Pressable className="border border-border rounded-full px-6 py-3" onPress={() => router.push("/organisations/apply")}>
              <Text className="font-semibold text-foreground">Apply now</Text>
            </Pressable>
            <Pressable className="flex-row items-center gap-1 px-2 py-3" onPress={() => router.push("/organisations/dashboard")}>
              <Text className="font-semibold text-accentText">Your organisation</Text>
              <AppIcon name="chevron" size={16} color={colors.brand.bright} />
            </Pressable>
          </View>
        </View>

        <Heading>Who can apply</Heading>
        <Text className="text-[15px] leading-6 text-muted">
          You apply on behalf of the organisation, so you must be authorised to act for it and its details
          must be accurate. KSI accepts these kinds of organisation:
        </Text>
        <View className="gap-2.5 mt-1">
          <Bullet>US 501(c)(3) public charity</Bullet>
          <Bullet>US church or religious organisation</Bullet>
          <Bullet>UK registered charity</Bullet>
          <Bullet>Canadian registered charity</Bullet>
          <Bullet>International NGO</Bullet>
          <Bullet>Other registered non-profit</Bullet>
        </View>

        <Heading>What you need</Heading>
        <View className="gap-3 mt-1">
          <Need>The organisation's legal name, and its tax ID or charity registration number (an EIN in the US).</Need>
          <Need>What kind of organisation it is, and the country it is registered in.</Need>
          <Need>Its registered address and its mission statement.</Need>
          <Need>A registration document: an IRS determination letter, a charity register entry or a certificate of registration, as a PDF or a photo up to 5MB.</Need>
          <Need>A contact email for the review. It is not shown publicly.</Need>
        </View>

        <Heading>How it works</Heading>
        <View className="mt-1">
          <Step n={1} title="Apply in the app" body="Fill in the application and attach your registration document. Applying takes a few minutes." />
          <Step n={2} title="A person reviews it" body="Someone at KSI reads every application, and every organisation is screened against international sanctions lists. It usually takes a day or two." />
          <Step n={3} title="Write a campaign" body="Once you are approved you get the verified badge. Each campaign is reviewed before it can take a gift." />
          <Step n={4} title="Get paid" body="Payouts go through Stripe, which verifies the organisation's identity and bank account first. An admin at KSI approves each payout before any money moves." />
        </View>

        <Heading>Fees</Heading>
        <Text className="text-[15px] leading-6 text-muted">
          KSI keeps {PLATFORM_FEE_PERCENT}% of each gift and your organisation receives {100 - PLATFORM_FEE_PERCENT}%. Stripe's card
          processing fee is paid out of KSI's share, so it is not an extra cost to you. When you withdraw, Stripe's payout fee of 0.25% + 25¢ comes off each
          withdrawal.
        </Text>

        {/* Bottom CTA */}
        <View className="bg-foreground/5 border border-border rounded-2xl p-5 gap-3 mt-4">
          <Text className="font-semibold text-foreground text-base">Ready? The application takes a few minutes.</Text>
          <Pressable className="self-start rounded-full px-7 py-3.5" style={{ backgroundColor: colors.brand.bright }} onPress={() => router.push("/organisations/apply")}>
            <Text className="font-bold" style={{ color: colors.brand.deep }}>Apply now</Text>
          </Pressable>
          <Text className="text-sm text-muted">
            Questions first? Write to{" "}
            <Text className="text-accentText">trust@kingdomseedinternational.org</Text>.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
