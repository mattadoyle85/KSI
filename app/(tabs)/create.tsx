import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

const OPTIONS: { key: string; label: string; hint: string; icon: IconName; href: string }[] = [
  { key: "post", label: "New post", hint: "Share a photo or update", icon: "image", href: "/create/post" },
  { key: "clip", label: "New clip", hint: "Record a short vertical video", icon: "clips", href: "/create/clip" },
  { key: "live", label: "Go live", hint: "Stream and take gifts in real time", icon: "live", href: "/create/live" },
];

export default function Create() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <Text className="font-display text-3xl text-foreground px-4 pt-2 pb-5">Create</Text>
      <View className="px-4 gap-3">
        {OPTIONS.map((o) => (
          <Pressable
            key={o.key}
            className="flex-row items-center gap-4 bg-foreground/5 border border-border rounded-2xl p-4 active:opacity-80"
            onPress={() => router.push(o.href as never)}
          >
            <View className="w-12 h-12 rounded-full items-center justify-center" style={{ backgroundColor: "rgba(52,211,153,0.15)" }}>
              <AppIcon name={o.icon} size={24} color={colors.brand.bright} />
            </View>
            <View className="flex-1">
              <Text className="font-semibold text-foreground text-base">{o.label}</Text>
              <Text className="text-sm text-muted">{o.hint}</Text>
            </View>
            <AppIcon name="chevron" size={18} color={tc.muted} />
          </Pressable>
        ))}
      </View>

      <Text className="text-center text-xs text-muted px-10 mt-8 leading-5">
        Posts, clips and live streams are checked to keep KSI safe. Giving goes
        straight to the verified charity.
      </Text>
    </View>
  );
}
