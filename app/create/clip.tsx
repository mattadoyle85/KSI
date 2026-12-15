/**
 * New reel — pick a short video from the in-app grid (native) or the library
 * (web), preview it full-screen, then share. The empty state is themed so the
 * grid's chrome contrasts; the preview is full-screen black.
 */
import { useState } from "react";
import { View, Text, Pressable, Alert } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { VideoPlayer } from "@/components/VideoPlayer";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { env } from "@/lib/env";
import { uploadMedia, createPost, type PickedMedia } from "@/features/create/upload";
import { MediaGrid } from "@/features/create/MediaGrid";
import { CreateModeSwitcher } from "@/features/create/CreateModeSwitcher";

export default function NewClip() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const [clip, setClip] = useState<PickedMedia | null>(null);
  const [busy, setBusy] = useState(false);

  const share = async () => {
    if (!clip) return;
    if (!env.apiConfigured) {
      Alert.alert("Demo", "Connect a backend to publish reels.", [{ text: "OK", onPress: () => router.back() }]);
      return;
    }
    setBusy(true);
    try {
      const { mediaId } = await uploadMedia(clip);
      await createPost({ mediaIds: [mediaId], mediaType: "video" });
      router.replace("/(tabs)/clips");
    } catch {
      setBusy(false);
      Alert.alert("Couldn't share", "Something went wrong uploading your reel. Please try again.");
    }
  };

  // Chosen: full-screen preview + share
  if (clip) {
    return (
      <View className="flex-1 bg-black" style={{ paddingTop: insets.top }}>
        <View className="absolute inset-0">
          <VideoPlayer url={clip.uri} muted={false} style={{ flex: 1 }} />
        </View>
        <View className="flex-row items-center justify-between px-4 h-12">
          <Pressable hitSlop={8} className="bg-black/40 rounded-full w-9 h-9 items-center justify-center" onPress={() => setClip(null)}>
            <AppIcon name="close" size={20} color="#fff" />
          </Pressable>
          <Text className="text-white font-semibold">New reel</Text>
          <Pressable hitSlop={8} onPress={share} disabled={busy}>
            <Text className="font-bold" style={{ color: busy ? "rgba(255,255,255,0.5)" : colors.brand.bright }}>
              {busy ? "Sharing…" : "Share"}
            </Text>
          </Pressable>
        </View>
        <View className="flex-1" />
        <View className="items-center" style={{ paddingBottom: insets.bottom + 24 }}>
          <Text className="text-white/70">Looks good? Share your reel</Text>
        </View>
      </View>
    );
  }

  // Empty: themed gallery grid to choose a video
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} onPress={() => router.back()}>
          <Text className="text-foreground text-base">Cancel</Text>
        </Pressable>
        <Text className="font-semibold text-foreground">New reel</Text>
        <View className="w-12" />
      </View>

      <View className="px-4 pt-1 pb-2">
        <Text className="font-semibold text-foreground">Choose a video</Text>
      </View>

      <View style={{ flex: 1 }}>
        <MediaGrid kind="videos" onChange={(n) => n[0] && setClip(n[0])} />
      </View>

      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 12, alignItems: "center" }}>
        <CreateModeSwitcher active="clip" />
      </View>
    </View>
  );
}
