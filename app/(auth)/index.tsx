import { View, Text, Pressable, ScrollView } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { FontAwesome } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme/colors";

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { continueAsGuest } = useAuth();

  return (
    <View className="flex-1 bg-canvas-dark">
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16, paddingHorizontal: 24, flexGrow: 1 }}
      >
        {/* Logo + tagline */}
        <View className="items-center gap-4 mt-6">
          <Image source={require("../../assets/icon.png")} style={{ width: 84, height: 84, borderRadius: 20 }} contentFit="cover" />
          <Text className="font-display text-4xl leading-[44px] text-text-dark text-center">
            Where hope streams live.
          </Text>
          <Text className="text-center text-base text-text-muted px-2">
            Watch verified ministries at work around the world, and give while it happens.
          </Text>
        </View>

        {/* Buttons */}
        <View className="gap-3 mt-10">
          <Pressable
            className="flex-row items-center justify-center gap-3 border border-brand-100 rounded-full py-4"
            onPress={continueAsGuest}
          >
            <FontAwesome name="google" size={20} color="#fff" />
            <Text className="text-text-dark font-semibold text-base">Continue with Google</Text>
          </Pressable>

          <Pressable
            className="flex-row items-center justify-center gap-3 bg-white rounded-full py-4"
            onPress={continueAsGuest}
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
            className="border border-brand-100 rounded-full py-4 items-center"
            onPress={() => router.push("/(auth)/register")}
          >
            <Text className="text-text-dark font-semibold text-base">Create account</Text>
          </Pressable>

          <Pressable className="items-center py-3" onPress={continueAsGuest}>
            <Text className="font-semibold" style={{ color: colors.brand.bright }}>Explore as guest</Text>
          </Pressable>
        </View>

        <View className="flex-1" />

        {/* Legal */}
        <Text className="text-center text-xs leading-5 text-text-muted mt-6">
          By continuing you confirm you are 13 or older and agree to our{" "}
          <Text className="underline">Terms</Text> and <Text className="underline">Privacy Policy</Text>.
          Posts, chat and messages are checked to keep KSI safe, and every charity here is verified.{" "}
          <Text className="underline">How we verify</Text>
        </Text>

        <View className="flex-row items-center justify-center gap-2 mt-5">
          <Text className="font-semibold text-sm" style={{ color: colors.brand.bright }}>What is KSI?</Text>
          <Text className="text-text-muted">·</Text>
          <Pressable onPress={() => router.push("/organisations")}>
            <Text className="font-semibold text-sm" style={{ color: colors.brand.bright }}>Representing a charity?</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
