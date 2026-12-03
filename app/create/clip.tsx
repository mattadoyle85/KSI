import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";

export default function NewClip() {
  const insets = useSafeAreaInsets();
  const [recording, setRecording] = useState(false);

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top }}>
      {/* Camera preview placeholder */}
      <View className="absolute inset-0 items-center justify-center bg-brand-deep">
        <AppIcon name="clips" size={64} color="#1f352a" filled />
        <Text className="text-text-muted mt-2">Camera preview</Text>
      </View>

      {/* Header */}
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} className="bg-black/40 rounded-full w-9 h-9 items-center justify-center" onPress={() => router.back()}>
          <AppIcon name="close" size={20} color="#fff" />
        </Pressable>
        <Text className="text-white font-semibold">New clip</Text>
        <View className="w-9" />
      </View>

      {/* Record control */}
      <View className="flex-1" />
      <View className="items-center" style={{ paddingBottom: insets.bottom + 28 }}>
        <Text className="text-white/70 mb-4">{recording ? "Recording…" : "Hold to record a short video"}</Text>
        <Pressable
          onPress={() => setRecording((r) => !r)}
          className="w-20 h-20 rounded-full items-center justify-center border-4 border-white/70"
        >
          <View
            style={{
              width: recording ? 28 : 60,
              height: recording ? 28 : 60,
              borderRadius: recording ? 6 : 30,
              backgroundColor: colors.danger,
            }}
          />
        </Pressable>
      </View>
    </View>
  );
}
