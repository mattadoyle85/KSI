import { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, TextInput, Alert, Modal, ScrollView } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { money } from "@/lib/format";
import { useCampaignList } from "@/features/give/useCampaigns";
import { sampleCampaign } from "@/features/give/sampleCampaigns";
import type { Campaign } from "@/features/give/types";
import { canBroadcast, startBroadcast, type StreamIngest, type BroadcastHandle } from "@/features/live/broadcast";
import { BroadcastPreview } from "@/features/live/BroadcastPreview";
import { LiveCameraPreview } from "@/features/live/LiveCameraPreview";
import { CreateModeSwitcher } from "@/features/create/CreateModeSwitcher";

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export default function GoLive() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState("");
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // Broadcaster state once we're actually pushing the camera.
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const liveRef = useRef<{ streamId: string; handle: BroadcastHandle } | null>(null);
  const isLive = previewUrl !== null;

  // Always release the camera + peer connection if we leave this screen.
  useEffect(() => {
    return () => {
      liveRef.current?.handle.stop().catch(() => {});
      liveRef.current = null;
    };
  }, []);

  // Live campaigns when a backend is configured; sample content otherwise so
  // the picker still has something to show in a demo build.
  const liveList = useCampaignList();
  const demoList = useMemo(() => ["camp-6", "camp-77"].map(sampleCampaign), []);
  const campaigns = env.apiConfigured ? liveList ?? [] : liveList ?? demoList;
  const loadingLive = env.apiConfigured && liveList === null;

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
      // Only forward a real backend campaign id; sample ids stay local.
      const campaignId = campaign && isUuid(campaign.id) ? campaign.id : null;
      const s = await api.post<{ id: string; ingest?: StreamIngest }>("/streams", { title: title.trim(), campaignId });

      // If the backend provisioned a live input and this build can publish, start
      // pushing the camera and switch this screen into broadcaster mode.
      if (s.ingest && canBroadcast) {
        const handle = await startBroadcast(s.ingest);
        if (handle) {
          liveRef.current = { streamId: s.id, handle };
          setPreviewUrl(handle.previewUrl);
          setBusy(false);
          return; // stay here as the broadcaster — see endLive()
        }
      }

      // No publisher (web/demo build) or the camera failed to start: the room,
      // chat and giving still work, so be honest and hand off to the room.
      Alert.alert(
        s.ingest ? "Couldn't start the camera" : "Stream created",
        s.ingest
          ? "We couldn't start your camera here. Your room, chat and giving are live — try again from a supported device."
          : "Live video publishing from the phone is coming in the device build — your room, chat and giving are live now.",
        [{ text: "Enter room", onPress: () => router.replace(`/live/${s.id}`) }]
      );
    } catch {
      setBusy(false);
      Alert.alert("Couldn't go live", "Something went wrong starting your stream. Please try again.");
    }
  };

  const endLive = async () => {
    const live = liveRef.current;
    if (!live) return;
    liveRef.current = null;
    setPreviewUrl(null);
    await live.handle.stop().catch(() => {});
    await api.post(`/streams/${live.streamId}/end`, {}).catch(() => {});
    router.back();
  };

  const select = (c: Campaign | null) => {
    setCampaign(c);
    setPickerOpen(false);
  };

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top }}>
      {/* Camera preview placeholder */}
      <View className="absolute inset-0 items-center justify-center bg-brand-deep">
        <AppIcon name="camera" size={64} color="#2A2730" />
        <Text className="text-muted mt-2">Camera preview</Text>
      </View>

      {/* Web: open the camera immediately via getUserMedia (native renders null
          and uses BroadcastPreview below). Released when we go live or leave. */}
      <View className="absolute inset-0">
        <LiveCameraPreview active={!isLive} />
      </View>

      {/* Live local camera (native broadcaster) covers everything once up */}
      <View className="absolute inset-0">
        <BroadcastPreview url={previewUrl} />
      </View>

      {/* Header */}
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} className="bg-black/40 rounded-full w-9 h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()}>
          <AppIcon name="close" size={20} color="#fff" />
        </Pressable>
        <View className="flex-row items-center bg-black/40 px-3 py-1.5 rounded-full gap-2">
          <View className="w-1.5 h-1.5 rounded-full bg-danger" />
          <Text className="text-white text-sm font-semibold">{isLive ? "LIVE" : "Go live"}</Text>
        </View>
        <View className="w-9" />
      </View>

      {/* Bottom setup */}
      <View className="flex-1" />
      <View className="px-4 gap-3" style={{ paddingBottom: insets.bottom + 16 }}>
        {!isLive && (
          <View className="items-center pb-1">
            <CreateModeSwitcher active="live" onDark />
          </View>
        )}
        {!isLive && (
          <>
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
              onPress={() => setPickerOpen(true)}
            >
              <AppIcon name="give" size={22} color={colors.gold.DEFAULT} />
              <View className="flex-1">
                <Text className="font-semibold text-white">Receive gifts for</Text>
                <Text className="text-sm text-white/60" numberOfLines={1}>
                  {campaign ? campaign.title : "No campaign — viewers can't give"}
                </Text>
              </View>
              <AppIcon name="chevron" size={18} color="rgba(255,255,255,0.5)" />
            </Pressable>
          </>
        )}

        <Pressable
          className="rounded-full py-4 items-center"
          style={{ backgroundColor: isLive ? "#e5484d" : colors.brand.bright, opacity: busy ? 0.6 : 1 }}
          disabled={busy}
          onPress={isLive ? endLive : goLive}
        >
          <Text className="font-bold text-base" style={{ color: isLive ? "#ffffff" : colors.brand.deep }}>
            {isLive ? "End live" : busy ? "Starting…" : "Go live"}
          </Text>
        </Pressable>
      </View>

      {/* Campaign picker */}
      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <Pressable className="flex-1 bg-black/60" onPress={() => setPickerOpen(false)} />
        <View
          className="absolute left-0 right-0 bottom-0 bg-brand-deep rounded-t-3xl border-t border-white/10"
          style={{ paddingBottom: insets.bottom + 8, maxHeight: "70%" }}
        >
          <View className="flex-row items-center justify-between px-5 pt-4 pb-2">
            <Text className="text-white text-base font-bold">Receive gifts for</Text>
            <Pressable hitSlop={8} onPress={() => setPickerOpen(false)} accessibilityRole="button" accessibilityLabel="Close">
              <AppIcon name="close" size={22} color="#fff" />
            </Pressable>
          </View>

          <ScrollView className="px-3" contentContainerStyle={{ paddingBottom: 12 }}>
            <PickerRow
              title="No campaign"
              subtitle="Viewers can't send gifts"
              selected={campaign === null}
              onPress={() => select(null)}
            />
            {loadingLive && campaigns.length === 0 ? (
              <Text className="text-white/50 text-center py-6">Loading campaigns…</Text>
            ) : (
              campaigns.map((c) => (
                <PickerRow
                  key={c.id}
                  title={c.title}
                  subtitle={`${c.charity.name} · ${money(c.raised, c.currency)} of ${money(c.goal, c.currency)}`}
                  selected={campaign?.id === c.id}
                  onPress={() => select(c)}
                />
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function PickerRow({
  title,
  subtitle,
  selected,
  onPress,
}: {
  title: string;
  subtitle: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      className="flex-row items-center gap-3 rounded-2xl px-4 py-3"
      style={{ backgroundColor: selected ? "rgba(255,255,255,0.12)" : "transparent" }}
      onPress={onPress}
    >
      <View
        className="w-5 h-5 rounded-full items-center justify-center border"
        style={{ borderColor: selected ? colors.brand.bright : "rgba(255,255,255,0.4)" }}
      >
        {selected ? <View className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colors.brand.bright }} /> : null}
      </View>
      <View className="flex-1">
        <Text className="text-white font-semibold" numberOfLines={1}>
          {title}
        </Text>
        <Text className="text-white/55 text-sm" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}
