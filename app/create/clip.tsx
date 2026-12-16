import { useState } from "react";
import { View, Text, Pressable, Alert } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { VideoPlayer } from "@/components/VideoPlayer";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { env } from "@/lib/env";
import { pickMedia, uploadMedia, createPost, type PickedMedia } from "@/features/create/upload";

export default function NewClip() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const [clip, setClip] = useState<PickedMedia | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = async () => {
    try {
      const picked = await pickMedia("videos");
      if (picked) setClip(picked);
    } catch {
      Alert.alert("Couldn't open your library", "Please allow video access and try again.");
    }
  };

  const share = async () => {
    if (!clip) return;
    if (!env.apiConfigured) {
      Alert.alert("Demo", "Connect a backend to publish clips.", [{ text: "OK", onPress: () => router.back() }]);
      return;
    }
    setBusy(true);
    try {
      const { mediaId } = await uploadMedia(clip);
      await createPost({ mediaIds: [mediaId], mediaType: "video" });
      router.replace("/(tabs)/clips");
    } catch {
      setBusy(false);
      Alert.alert("Couldn't share", "Something went wrong uploading your clip. Please try again.");
    }
  };

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top }}>
      {/* Preview (chosen clip) or camera placeholder */}
      {clip ? (
        <View className="absolute inset-0">
          <VideoPlayer url={clip.uri} muted={false} style={{ flex: 1 }} />
        </View>
      ) : (
        <View className="absolute inset-0 items-center justify-center bg-brand-deep">
          <AppIcon name="clips" size={64} color="#1f352a" filled />
          <Text className="text-muted mt-2">Record or choose a clip</Text>
        </View>
      )}

      {/* Header */}
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} className="bg-black/40 rounded-full w-9 h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()}>
          <AppIcon name="close" size={20} color="#fff" />
        </Pressable>
        <Text className="text-white font-semibold">New clip</Text>
        {clip ? (
          <Pressable hitSlop={8} onPress={share} disabled={busy}>
            <Text className="font-bold" style={{ color: busy ? tc.muted : colors.brand.bright }}>
              {busy ? "Sharing…" : "Share"}
            </Text>
          </Pressable>
        ) : (
          <View className="w-9" />
        )}
      </View>

      {/* Control */}
      <View className="flex-1" />
      <View className="items-center" style={{ paddingBottom: insets.bottom + 28 }}>
        <Text className="text-white/70 mb-4">{clip ? "Looks good? Share your clip" : "Choose a short video to share"}</Text>
        <Pressable
          onPress={clip ? () => setClip(null) : choose}
          className="w-20 h-20 rounded-full items-center justify-center border-4 border-white/70"
        >
          <View
            style={{
              width: clip ? 28 : 60,
              height: clip ? 28 : 60,
              borderRadius: clip ? 6 : 30,
              backgroundColor: colors.danger,
            }}
          />
        </Pressable>
      </View>
    </View>
  );
}
