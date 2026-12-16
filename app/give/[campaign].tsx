import { useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Switch, Alert } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { money } from "@/lib/format";
import { PRESET_AMOUNTS } from "@/features/give/sampleCampaigns";
import { platformFee, PLATFORM_FEE_PERCENT, processingFee } from "@/features/give/types";
import { useCampaign, donate } from "@/features/give/useCampaigns";
import { CampaignMissing } from "@/features/give/CampaignMissing";
import { confirmDonation } from "@/features/give/payments";

const VERIFIED_BLUE = "#5b7cf0";

export default function GiveSheet() {
  const tc = useThemeColors();
  const { campaign, stream } = useLocalSearchParams<{ campaign: string; stream?: string }>();
  const campaignId = campaign ?? "camp";
  const insets = useSafeAreaInsets();
  const { campaign: c, live, loading } = useCampaign(campaignId);

  const [amount, setAmount] = useState<number>(25);
  const [custom, setCustom] = useState(false);
  const [customText, setCustomText] = useState("");
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [coverFees, setCoverFees] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const gift = custom ? Math.max(0, parseFloat(customText) || 0) : amount;
  const fee = coverFees ? processingFee(gift) : 0;
  const total = gift + fee;

  if (!c) return <CampaignMissing loading={loading} />;

  const charityShort = c.charity.name.split(",")[0];

  const onGive = async () => {
    if (gift <= 0 || submitting) return;

    // No real campaign behind this id (e.g. launched from a post): demo only.
    if (!live) {
      Alert.alert(
        "Demo build",
        `This would charge ${money(total, c.currency, { cents: true })} via Stripe. Connect your backend + Stripe keys to take real gifts.`,
        [{ text: "OK" }]
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await donate(campaignId, {
        amountCents: Math.round(gift * 100),
        coverFees,
        anonymous,
        message: message.trim() || undefined,
        streamId: stream || undefined,
      });
      // A real backend returns a Stripe PaymentIntent client secret → present
      // the native PaymentSheet to collect the card and confirm the charge. The
      // webhook finalizes the donation server-side. (A demo/static build echoes
      // a succeeded donation with no clientSecret, so we skip straight to the
      // thank-you.)
      if (result.clientSecret) {
        const outcome = await confirmDonation(result.clientSecret);
        if (outcome === "canceled") {
          setSubmitting(false);
          return; // user backed out of the sheet — stay on the give screen
        }
        if (outcome === "failed") {
          setSubmitting(false);
          Alert.alert("Payment not completed", "Your card wasn't charged. Please try again.", [{ text: "OK" }]);
          return;
        }
      }
      if (stream) {
        // Gift made inside a live room — the gift broadcasts into the chat, so
        // go back to the stream rather than the campaign page.
        router.replace(`/live/${stream}`);
      } else {
        // Return to the campaign, which refetches and shows the new total — this
        // is the confirmation. (RN's Alert is a no-op on web, so don't rely on it.)
        router.replace(`/campaign/${campaignId}?thanks=1`);
      }
    } catch {
      setSubmitting(false);
      Alert.alert("Something went wrong", "We couldn't complete your gift. Please try again.", [{ text: "OK" }]);
    }
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-4 h-12">
        <Pressable
          hitSlop={8}
          className="bg-foreground/10 rounded-full w-8 h-8 items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
        >
          <AppIcon name="close" size={20} color={tc.foreground} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 16 }}>
        <Text className="font-display text-3xl leading-9 text-foreground">Give to {c.title}</Text>

        {/* Charity card */}
        <View className="flex-row items-center gap-3 bg-foreground/5 border border-border rounded-2xl p-3">
          <Avatar author={{ id: c.charity.id, name: c.charity.name, handle: c.charity.id }} size={44} />
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="flex-1 font-semibold text-foreground" numberOfLines={1}>
                {c.charity.name}
              </Text>
              {c.charity.verified ? <AppIcon name="verified" size={16} color={VERIFIED_BLUE} filled /> : null}
            </View>
            <Text className="text-xs text-muted">Reviewed and approved by KSI</Text>
          </View>
        </View>

        <Pressable onPress={() => router.replace("/(tabs)/search")}>
          <Text className="font-semibold text-accentText">
            Give to a different campaign
          </Text>
        </Pressable>

        {/* Amount grid */}
        <View className="flex-row flex-wrap -m-1">
          {PRESET_AMOUNTS.map((a) => {
            const selected = !custom && amount === a;
            return (
              <View key={a} className="w-1/3 p-1">
                <Pressable
                  onPress={() => {
                    setCustom(false);
                    setAmount(a);
                  }}
                  className="rounded-2xl py-5 items-center border"
                  style={{
                    borderColor: selected ? colors.gold.DEFAULT : colors.brand[100],
                    backgroundColor: selected ? "rgba(224,182,58,0.12)" : "rgba(255,255,255,0.04)",
                  }}
                >
                  <Text
                    className="text-xl font-semibold"
                    style={{ color: selected ? colors.gold.DEFAULT : tc.foreground }}
                  >
                    ${a}
                  </Text>
                </Pressable>
              </View>
            );
          })}
          {/* Custom */}
          <View className="w-1/3 p-1">
            <Pressable
              onPress={() => setCustom(true)}
              className="rounded-2xl py-5 items-center border"
              style={{
                borderColor: custom ? colors.gold.DEFAULT : colors.brand[100],
                backgroundColor: custom ? "rgba(224,182,58,0.12)" : "rgba(255,255,255,0.04)",
              }}
            >
              <Text
                className="text-xl font-semibold"
                style={{ color: custom ? colors.gold.DEFAULT : tc.foreground }}
              >
                Custom
              </Text>
            </Pressable>
          </View>
        </View>

        {custom ? (
          <View className="flex-row items-center bg-foreground/5 border border-border rounded-2xl px-4 h-14">
            <Text className="text-2xl font-display text-money">$</Text>
            <TextInput
              className="flex-1 ml-1 text-2xl text-foreground font-semibold"
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={tc.muted}
              value={customText}
              onChangeText={setCustomText}
              autoFocus
            />
          </View>
        ) : null}

        {/* Message */}
        <View className="bg-foreground/5 border border-border rounded-2xl p-3">
          <TextInput
            className="text-foreground min-h-[88px]"
            style={{ textAlignVertical: "top" }}
            multiline
            maxLength={200}
            placeholder="Add a message for the stream (optional)"
            placeholderTextColor={tc.muted}
            value={message}
            onChangeText={setMessage}
          />
          <Text className="text-right text-xs text-muted">{message.length}/200</Text>
        </View>

        {/* Give anonymously */}
        <View className="flex-row items-center">
          <View className="flex-1 pr-3">
            <Text className="font-semibold text-foreground">Give anonymously</Text>
            <Text className="text-sm text-muted">Your name stays off the stream and donor lists</Text>
          </View>
          <Switch
            value={anonymous}
            onValueChange={setAnonymous}
            trackColor={{ true: colors.brand.DEFAULT, false: "#2a3a30" }}
            thumbColor="#ffffff"
          />
        </View>

        {/* Cover fees */}
        <Pressable className="flex-row gap-3" onPress={() => setCoverFees((v) => !v)}>
          <View
            className="w-6 h-6 rounded-md items-center justify-center mt-0.5"
            style={{
              backgroundColor: coverFees ? colors.brand.bright : "transparent",
              borderWidth: coverFees ? 0 : 1.5,
              borderColor: colors.brand[100],
            }}
          >
            {coverFees ? <AppIcon name="check" size={16} color="#0a1410" /> : null}
          </View>
          <View className="flex-1">
            <Text className="font-semibold text-foreground">
              Cover card processing fees {fee > 0 ? `(+${money(fee, c.currency, { cents: true })})` : ""}
            </Text>
            <Text className="text-sm text-muted">Helps KSI pay the card fee on your gift</Text>
          </View>
        </Pressable>

        {/* Where the gift goes */}
        {gift > 0 ? (
          <Text className="text-sm text-muted">
            {charityShort} receives {money(gift - platformFee(gift), c.currency, { cents: true })}. KSI keeps {PLATFORM_FEE_PERCENT}% (
            {money(platformFee(gift), c.currency, { cents: true })}) to pay card fees and run the platform.
          </Text>
        ) : null}
      </ScrollView>

      {/* Sticky footer */}
      <View
        className="flex-row items-center gap-3 px-4 pt-3 border-t border-border bg-background"
        style={{ paddingBottom: insets.bottom + 10 }}
      >
        <View>
          <Text className="text-xs text-muted">Your gift</Text>
          <Text className="text-xl font-bold text-foreground">{money(gift, c.currency, { cents: true })}</Text>
        </View>
        <Pressable
          className="flex-1 bg-gold rounded-full py-3.5 items-center active:opacity-90"
          onPress={onGive}
          disabled={gift <= 0 || submitting}
          style={{ opacity: gift <= 0 || submitting ? 0.5 : 1 }}
        >
          <Text className="text-brand-deep font-bold text-base">
            {submitting ? "Giving…" : `Give ${money(total, c.currency, { cents: true })}`}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
