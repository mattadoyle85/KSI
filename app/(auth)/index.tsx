import { View, Text, Pressable, ScrollView, Linking } from "react-native";
import { KsIcon } from "@/components/KsLogo";
import { router } from "expo-router";
import { FontAwesome } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { notify } from "@/lib/notify";
import { colors } from "@/theme/colors";
import { AuthButton } from "@/components/AuthButton";
import { AuthBackdrop } from "@/components/AuthBackdrop";
import { IntroVideoCard } from "@/components/IntroVideoCard";

// Full terms & privacy live on the marketing site. TODO: swap for the real
// Terms/Privacy page URL once confirmed.
const LEGAL_URL = "https://mattadoyle85.github.io/KSI/";

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { continueAsGuest } = useAuth();

  // Google / Apple are still pending provider setup (env.socialAuthEnabled).
  // Until then, offer a clear "coming soon" rather than a failed popup.
  const onGoogle = async () => {
    if (!env.socialAuthEnabled) {
      notify("Coming soon", "Google sign-in isn't switched on yet. Use email, or explore as a guest.");
      return;
    }
    try {
      await firebaseAuth.google();
    } catch (e: any) {
      if (e?.code !== "auth/popup-closed-by-user") notify("Google sign-in failed", String(e?.message ?? e));
    }
  };
  const onApple = async () => {
    if (!env.socialAuthEnabled) {
      notify("Coming soon", "Apple sign-in isn't switched on yet. Use email, or explore as a guest.");
      return;
    }
    try {
      await firebaseAuth.apple();
    } catch (e: any) {
      if (e?.code !== "ERR_REQUEST_CANCELED") notify("Apple sign-in failed", String(e?.message ?? e));
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <AuthBackdrop />
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 20,
          paddingHorizontal: 24,
          flexGrow: 1,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 400, flex: 1 }}>
          {/* small top gap — keep the logo high on the page */}
          <View style={{ height: 8 }} />

          {/* Logo + tagline, centred */}
          <View className="items-center" style={{ gap: 14 }}>
            <View className="items-center" style={{ gap: 14 }}>
              <KsIcon height={32} color={colors.warm.periwinkle} />
            </View>
            <Text className="font-display text-5xl leading-[52px] text-center" style={{ color: colors.warm.periwinkle }}>
              Where hope streams live.
            </Text>
            <Text className="text-center text-base px-2" style={{ color: colors.warm.muted }}>
              Watch verified ministries at work around the world, and give while it happens.
            </Text>
          </View>

          {/* Intro video */}
          <View style={{ marginTop: 16 }}>
            <IntroVideoCard />
          </View>

          {/* space between the video and the action buttons */}
          <View style={{ flex: 1, minHeight: 16 }} />

          {/* Buttons */}
          <View style={{ gap: 12 }}>
            <AuthButton variant="primary" label="Log in" onPress={() => router.push("/(auth)/login")} />
            <AuthButton variant="blue" label="Create account" onPress={() => router.push("/(auth)/register")} />
            <AuthButton
              variant="glass"
              label="Continue with Google"
              icon={<FontAwesome name="google" size={18} color={colors.warm.cream} />}
              onPress={onGoogle}
            />
            <AuthButton
              variant="glass"
              label="Continue with Apple"
              icon={<FontAwesome name="apple" size={20} color={colors.warm.cream} />}
              onPress={onApple}
            />

            <Pressable className="items-center py-3" onPress={continueAsGuest}>
              <Text style={{ color: colors.warm.blue, fontWeight: "600" }}>Explore as guest</Text>
            </Pressable>
          </View>

          {/* push legal to the bottom */}
          <View style={{ flex: 1, minHeight: 24 }} />

          {/* Legal — compact; full terms live on the website. */}
          <View className="flex-row items-center justify-center gap-2">
            <Text className="text-xs" style={{ color: colors.warm.muted }}>13+</Text>
            <Text style={{ color: colors.warm.muted }}>·</Text>
            <Pressable onPress={() => Linking.openURL(LEGAL_URL)}>
              <Text className="text-xs underline" style={{ color: colors.warm.muted }}>Terms &amp; Privacy</Text>
            </Pressable>
          </View>

          <View className="flex-row items-center justify-center gap-2 mt-3">
            <Text className="font-semibold text-sm" style={{ color: colors.warm.blue }}>What is KSI?</Text>
            <Text style={{ color: colors.warm.muted }}>·</Text>
            <Pressable onPress={() => router.push("/organisations")}>
              <Text className="font-semibold text-sm" style={{ color: colors.warm.blue }}>Representing a charity?</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
