import { View, Text, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";

const OPTIONS = [
  { key: "post", label: "Post", hint: "Share a photo or update", icon: "create" as const },
  { key: "clip", label: "Clip", hint: "Record a short video", icon: "clips" as const },
  { key: "live", label: "Go live", hint: "Start a live stream", icon: "live" as const },
];

export default function Create() {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-canvas-light dark:bg-canvas-dark" style={{ paddingTop: insets.top }}>
      <Text className="font-display text-3xl text-text-light dark:text-text-dark px-4 pt-2 pb-4">
        Create
      </Text>
      <View className="px-4 gap-3">
        {OPTIONS.map((o) => (
          <Pressable
            key={o.key}
            className="flex-row items-center gap-4 bg-black/20 dark:bg-white/5 border border-brand-100 rounded-2xl p-4 active:opacity-80"
          >
            <View className="w-11 h-11 rounded-full items-center justify-center bg-brand/15">
              <AppIcon name={o.icon} size={22} color={colors.brand.bright} />
            </View>
            <View className="flex-1">
              <Text className="font-semibold text-text-light dark:text-text-dark">{o.label}</Text>
              <Text className="text-sm text-text-muted">{o.hint}</Text>
            </View>
            <AppIcon name="back" size={18} color={colors.text.muted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
