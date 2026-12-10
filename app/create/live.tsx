import { useState } from "react";
import { View, Text, Pressable, TextInput, Alert } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { sampleCampaign } from "@/features/give/sampleCampaigns";

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export default function GoLive() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState("");
  const [campaign, setCampaign] = useState<string | null>("camp-6");
  const [busy, setBusy] = useState(false);

  const goLive = async () => {
    if (!title.trim()) {
      Alert.alert("Add a title", "Give your stream a title so people know what it's about.");
      return;
    }
    if (!env.apiConfigured) {
      Alert.alert("Go live (demo)", "In a real build this starts the broadcast via your streaming + realtime backend.", [
        { text: "OK", onPress: () => router.back() },
      ]);
      return;
    }
    setBusy(true);
    try {
      // The campaign picker is still a sample toggle; only forward a real id.
      const campaignId = campaign && isUuid(campaign) ? campaign : null;
      const s = await api.post<{ id: string }>("/streams", { title: title.trim(), campaignId });
      router.replace(`/live/${s.id}`);
    } catch {
      setBusy(false);
      Alert.alert("Couldn't go live", "Something went wrong starting your stream. Please try again.");
    }
  };

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top }}>
      {/* Camera preview placeholder */}
      <View className="absolute inset-0 items-center justify-center bg-brand-deep">
        <AppIcon name="camera" size={64} color="#1f352a" />
        <Text className="text-muted mt-2">Camera preview</Text>
      </View>

      {/* Header */}
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} className="bg-black/40 rounded-full w-9 h-9 items-center justify-center" onPress={() => router.back()}>
          <AppIcon name="close" size={20} color="#fff" />
        </Pressable>
        <View className="flex-row items-center bg-black/40 px-3 py-1.5 rounded-full gap-2">
          <View className="w-1.5 h-1.5 rounded-full bg-danger" />
          <Text className="text-white text-sm font-semibold">Go live</Text>
        </View>
        <View className="w-9" />
      </View>

      {/* Bottom setup */}
      <View className="flex-1" />
      <View className="px-4 gap-3" style={{ paddingBottom: insets.bottom + 16 }}>
        <View className="bg-foreground/10 border border-white/15 rounded-2xl px-4 h-12 justify-center">
          <TextInput
            className="text-white"
            placeholder="Add a title for your stream…"
            placeholderTextColor="rgba(255,255,255,0.5)"
            value={title}
            onChangeText={setTitle}
          />
        </View>

        <Pressable
          className="flex-row items-center gap-3 bg-foreground/10 border border-white/15 rounded-2xl px-4 py-3"
          onPress={() => setCampaign((c) => (c ? null : "camp-6"))}
        >
          <AppIcon name="give" size={22} color={colors.gold.DEFAULT} />
          <View className="flex-1">
            <Text className="font-semibold text-white">Receive gifts for</Text>
            <Text className="text-sm text-white/60" numberOfLines={1}>
              {campaign ? sampleCampaign(campaign).title : "No campaign — viewers can't give"}
            </Text>
          </View>
          <AppIcon name="chevron" size={18} color="rgba(255,255,255,0.5)" />
        </Pressable>

        <Pressable
          className="rounded-full py-4 items-center"
          style={{ backgroundColor: colors.brand.bright, opacity: busy ? 0.6 : 1 }}
          disabled={busy}
          onPress={goLive}
        >
          <Text className="font-bold text-base" style={{ color: colors.brand.deep }}>
            {busy ? "Starting…" : "Go live"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
