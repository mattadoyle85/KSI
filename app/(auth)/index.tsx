import { View, Text, Pressable, ScrollView, Alert } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { FontAwesome } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorScheme } from "nativewind";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { colors } from "@/theme/colors";
import { GlassButton } from "@/components/GlassButton";

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { continueAsGuest } = useAuth();
  const { colorScheme } = useColorScheme();
  const fg = colorScheme === "dark" ? colors.white : colors.brand.deep;

  // Google / Apple are still pending provider setup (env.socialAuthEnabled).
  // Until then, offer a clear "coming soon" rather than a failed popup.
  const onGoogle = async () => {
    if (!env.socialAuthEnabled) {
      Alert.alert("Coming soon", "Google sign-in isn't switched on yet. Use email, or explore as a guest.");
      return;
    }
    try {
      await firebaseAuth.google();
    } catch (e: any) {
      if (e?.code !== "auth/popup-closed-by-user") Alert.alert("Google sign-in failed", String(e?.message ?? e));
    }
  };
  const onApple = async () => {
    if (!env.socialAuthEnabled) {
      Alert.alert("Coming soon", "Apple sign-in isn't switched on yet. Use email, or explore as a guest.");
      return;
    }
    try {
      await firebaseAuth.apple();
    } catch (e: any) {
      if (e?.code !== "ERR_REQUEST_CANCELED") Alert.alert("Apple sign-in failed", String(e?.message ?? e));
    }
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 16,
          paddingHorizontal: 24,
          flexGrow: 1,
          alignItems: "center",
        }}
      >
        <View className="w-full max-w-[440px] flex-1">
          {/* Logo + tagline */}
          <View className="items-center gap-4 mt-6">
            <Image source={require("../../assets/icon.png")} style={{ width: 84, height: 84, borderRadius: 20 }} contentFit="cover" />
            <Text className="font-display text-4xl leading-[44px] text-foreground text-center">
              Where hope streams live.
            </Text>
            <Text className="text-center text-base text-muted px-2">
              Watch verified ministries at work around the world, and give while it happens.
            </Text>
          </View>

          {/* Buttons */}
          <View className="gap-3 mt-10">
            <GlassButton
              variant="glass"
              label="Continue with Google"
              textColor={fg}
              icon={<FontAwesome name="google" size={20} color={fg} />}
              onPress={onGoogle}
            />
            <GlassButton
              variant="glass"
              label="Continue with Apple"
              textColor={fg}
              icon={<FontAwesome name="apple" size={22} color={fg} />}
              onPress={onApple}
            />
            <GlassButton variant="primary" label="Log in" onPress={() => router.push("/(auth)/login")} />
            <GlassButton variant="gold" label="Create account" onPress={() => router.push("/(auth)/register")} />

            <Pressable className="items-center py-3" onPress={continueAsGuest}>
              <Text className="font-semibold text-accentText">Explore as guest</Text>
            </Pressable>
          </View>

          <View className="flex-1" />

          {/* Legal */}
          <Text className="text-center text-xs leading-5 text-muted mt-6">
            By continuing you confirm you are 13 or older and agree to our{" "}
            <Text className="underline">Terms</Text> and <Text className="underline">Privacy Policy</Text>.
            Posts, chat and messages are checked to keep KSI safe, and every charity here is verified.{" "}
            <Text className="underline">How we verify</Text>
          </Text>

          <View className="flex-row items-center justify-center gap-2 mt-5">
            <Text className="font-semibold text-sm text-accentText">What is KSI?</Text>
            <Text className="text-muted">·</Text>
            <Pressable onPress={() => router.push("/organisations")}>
              <Text className="font-semibold text-sm text-accentText">Representing a charity?</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
