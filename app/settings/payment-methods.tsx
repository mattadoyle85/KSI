/**
 * Payment methods — placeholder. The saved-card flow (Stripe Customer +
 * SetupIntent, add/remove cards, reuse at donate time) lands in the follow-up
 * payments PR; this gives Settings a real destination in the meantime.
 */
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { useThemeColors } from "@/theme/useTheme";

export default function PaymentMethods() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-3 h-12 gap-1">
        <Pressable
          hitSlop={8}
          className="w-9 h-9 items-center justify-center"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/settings" as never))}
        >
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">Payment methods</Text>
      </View>

      <View className="flex-1 items-center justify-center px-10 gap-3">
        <AppIcon name="give" size={44} color={tc.muted} />
        <Text className="text-foreground font-semibold text-base text-center">Saved cards are coming soon</Text>
        <Text className="text-muted text-center leading-5">
          You'll be able to save a card here and reuse it when you give, once payments are live.
        </Text>
      </View>
    </View>
  );
}
