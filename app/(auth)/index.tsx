import { View, Text, Pressable, ScrollView, Alert } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { FontAwesome } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { colors } from "@/theme/colors";

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { continueAsGuest } = useAuth();

  // When Firebase is configured, these sign in for real; otherwise the demo
  // build enters as a guest. Sign-in success flips the navigator to the tabs
  // via the AuthProvider, so there's no manual navigation here.
  const onGoogle = async () => {
    if (!env.firebaseEnabled) return continueAsGuest();
    try {
      await firebaseAuth.google();
    } catch (e: any) {
      if (e?.code !== "auth/popup-closed-by-user") Alert.alert("Google sign-in failed", String(e?.message ?? e));
    }
  };
  const onApple = async () => {
    if (!env.firebaseEnabled) return continueAsGuest();
    try {
      await firebaseAuth.apple();
    } catch (e: any) {
      if (e?.code !== "ERR_REQUEST_CANCELED") Alert.alert("Apple sign-in failed", String(e?.message ?? e));
    }
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16, paddingHorizontal: 24, flexGrow: 1 }}
      >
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
          <Pressable
            className="flex-row items-center justify-center gap-3 border border-border rounded-full py-4"
            onPress={onGoogle}
          >
            <FontAwesome name="google" size={20} color="#fff" />
            <Text className="text-foreground font-semibold text-base">Continue with Google</Text>
          </Pressable>

          <Pressable
            className="flex-row items-center justify-center gap-3 bg-white rounded-full py-4"
            onPress={onApple}
          >
            <FontAwesome name="apple" size={22} color="#000" />
            <Text className="text-black font-semibold text-base">Continue with Apple</Text>
          </Pressable>

          <Pressable
            className="rounded-full py-4 items-center"
            style={{ backgroundColor: colors.brand.bright }}
            onPress={() => router.push("/(auth)/login")}
          >
            <Text className="font-bold text-base" style={{ color: colors.brand.deep }}>Log in</Text>
          </Pressable>

          <Pressable
            className="border border-border rounded-full py-4 items-center"
            onPress={() => router.push("/(auth)/register")}
          >
            <Text className="text-foreground font-semibold text-base">Create account</Text>
          </Pressable>

          <Pressable className="items-center py-3" onPress={continueAsGuest}>
            <Text className="font-semibold" style={{ color: colors.brand.bright }}>Explore as guest</Text>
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
          <Text className="font-semibold text-sm" style={{ color: colors.brand.bright }}>What is KSI?</Text>
          <Text className="text-muted">·</Text>
          <Pressable onPress={() => router.push("/organisations")}>
            <Text className="font-semibold text-sm" style={{ color: colors.brand.bright }}>Representing a charity?</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
