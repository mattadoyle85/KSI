/** Shown in place of a campaign while it loads, or when there is no such campaign. */
import { ActivityIndicator, Pressable, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { EmptyState } from "@/components/EmptyState";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

export function CampaignMissing({ loading }: { loading: boolean }) {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-3 h-12">
        <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}>
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
      </View>
      {loading ? (
        <ActivityIndicator color={colors.brand.bright} style={{ marginTop: 64 }} />
      ) : (
        <EmptyState icon="give" title="Campaign not found" body="It may have ended, or the link may be wrong." action={{ label: "See campaigns", onPress: () => router.replace("/(tabs)/search") }} />
      )}
    </View>
  );
}
