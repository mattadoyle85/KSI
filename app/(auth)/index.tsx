import { View, Text, Pressable, ScrollView } from "react-native";
import { Image } from "expo-image";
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
          {/* top breathing room */}
          <View style={{ flex: 1, minHeight: 32 }} />

          {/* Logo + tagline, centred */}
          <View className="items-center" style={{ gap: 18 }}>
            <Image
              source={require("../../assets/icon.png")}
              style={{ width: 72, height: 72, borderRadius: 18 }}
              contentFit="cover"
            />
            <Text className="font-display text-4xl leading-[44px] text-center" style={{ color: colors.warm.cream }}>
              Where{" "}
              <Text className="font-displayItalic" style={{ color: colors.warm.cream }}>
                hope streams
              </Text>{" "}
              live.
            </Text>
            <Text className="text-center text-base px-2" style={{ color: colors.warm.muted }}>
              Watch verified ministries at work around the world, and give while it happens.
            </Text>
          </View>

          {/* space between tagline and the action buttons */}
          <View style={{ flex: 1, minHeight: 36 }} />

          {/* Buttons */}
          <View style={{ gap: 12 }}>
            <AuthButton variant="primary" label="Log in" onPress={() => router.push("/(auth)/login")} />
            <AuthButton variant="gold" label="Create account" onPress={() => router.push("/(auth)/register")} />
            <AuthButton
              variant="outline"
              label="Continue with Google"
              icon={<FontAwesome name="google" size={18} color={colors.warm.cream} />}
              onPress={onGoogle}
            />
            <AuthButton
              variant="outline"
              label="Continue with Apple"
              icon={<FontAwesome name="apple" size={20} color={colors.warm.cream} />}
              onPress={onApple}
            />

            <Pressable className="items-center py-3" onPress={continueAsGuest}>
              <Text style={{ color: colors.gold.light, fontWeight: "600" }}>Explore as guest</Text>
            </Pressable>
          </View>

          {/* push legal to the bottom */}
          <View style={{ flex: 1, minHeight: 24 }} />

          {/* Legal */}
          <Text className="text-center text-xs leading-5" style={{ color: colors.warm.muted }}>
            By continuing you confirm you are 13 or older and agree to our{" "}
            <Text className="underline">Terms</Text> and <Text className="underline">Privacy Policy</Text>.
            Posts, chat and messages are checked to keep KSI safe, and every charity here is verified.{" "}
            <Text className="underline">How we verify</Text>
          </Text>

          <View className="flex-row items-center justify-center gap-2 mt-4">
            <Text className="font-semibold text-sm" style={{ color: colors.gold.light }}>What is KSI?</Text>
            <Text style={{ color: colors.warm.muted }}>·</Text>
            <Pressable onPress={() => router.push("/organisations")}>
              <Text className="font-semibold text-sm" style={{ color: colors.gold.light }}>Representing a charity?</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
