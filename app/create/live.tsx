import { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Pressable, TextInput, Modal, ScrollView, ActivityIndicator } from "react-native";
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
import { Countdown } from "@/features/live/Countdown";
import { CreateModeSwitcher } from "@/features/create/CreateModeSwitcher";

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

// How long to wait for the camera/WHIP publisher to connect before giving up,
// so the broadcaster never hangs forever on "Starting…".
const CONNECT_TIMEOUT_MS = 15000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

/**
 * Broadcaster phases:
 *   idle       — composing (title + campaign), not yet live
 *   countdown  — 3-2-1 overlay before we actually connect
 *   connecting — creating the stream + connecting the publisher
 *   live       — broadcasting (or, in the demo build, a local preview)
 *   error      — connect failed; show a message and let them retry
 */
type Phase = "idle" | "countdown" | "connecting" | "live" | "error";

export default function GoLive() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState("");
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Local camera preview URL once the native broadcaster is pushing.
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  // True only when we're actually pushing camera video to viewers (native WHIP
  // publisher). On web / when no live-video provider is configured we still go
  // live for chat + gifts, but no video is published — used for an honest note.
  const [publishing, setPublishing] = useState(false);
  const liveRef = useRef<{ streamId: string; handle: BroadcastHandle } | null>(null);

  const isLive = phase === "live";
  const working = phase === "countdown" || phase === "connecting";
  const setup = phase === "idle" || phase === "error";
  const hasTitle = title.trim().length > 0;

  // Always release the camera + peer connection if we leave this screen, and —
  // since the host now stays here while live — end the stream too, so a host who
  // leaves without tapping "End live" (back gesture, header X, screen unmount)
  // never leaves a stream stuck "live" on the backend. (endLive clears liveRef
  // before navigating, so this won't double-end a normal End live.)
  useEffect(() => {
    return () => {
      const live = liveRef.current;
      liveRef.current = null;
      if (live) {
        live.handle.stop().catch(() => {});
        api.post(`/streams/${live.streamId}/end`, {}).catch(() => {});
      }
    };
  }, []);

  // Live campaigns when a backend is configured; sample content otherwise so
  // the picker still has something to show in a demo build.
  const liveList = useCampaignList();
  const demoList = useMemo(() => ["camp-6", "camp-77"].map(sampleCampaign), []);
  const campaigns = env.apiConfigured ? liveList ?? [] : liveList ?? demoList;
  const loadingLive = env.apiConfigured && liveList === null;

  // Tapping "Go live": validate, then run the 3-2-1 countdown. The actual
  // connect happens when the countdown finishes (see beginBroadcast).
  const startCountdown = () => {
    if (!hasTitle || working) return;
    setErrorMsg(null);
    setPhase("countdown");
  };

  // Called by the countdown when it reaches zero: create the stream, connect the
  // publisher, and flip to live — with a timeout/error path so we never hang.
  const beginBroadcast = async () => {
    setPhase("connecting");

    // Demo build (no backend): there's no stream to create, so just show the
    // local broadcaster view — the full flow still works end-to-end.
    if (!env.apiConfigured) {
      setPhase("live");
      return;
    }

    let createdId: string | null = null;
    try {
      // Only forward a real backend campaign id; sample ids stay local.
      const campaignId = campaign && isUuid(campaign.id) ? campaign.id : null;
      const s = await api.post<{ id: string; ingest?: StreamIngest }>("/streams", {
        title: title.trim(),
        campaignId,
      });
      createdId = s.id;

      // If the backend provisioned a live input and this build can publish, push
      // the camera, then mark the stream live and stay here as the broadcaster.
      if (s.ingest && canBroadcast) {
        const handle = await withTimeout(startBroadcast(s.ingest), CONNECT_TIMEOUT_MS);
        if (!handle) throw new Error("camera");
        liveRef.current = { streamId: s.id, handle };
        setPreviewUrl(handle.previewUrl);
        setPublishing(true);
        // Publisher is connected → flip starting → live (best-effort; viewers'
        // rooms get a realtime status push from the backend).
        await api.post(`/streams/${s.id}/live`, {}).catch(() => {});
        setPhase("live");
        return;
      }

      // No camera publisher on this build (web, or native without a live-video
      // provider): we can't push video to viewers from here, but the room, chat
      // and giving are real. Flip it live so it's discoverable, and STAY on this
      // screen as the broadcaster (the local camera self-view) — never hand the
      // host off to the viewer room, which would look like a blank screen because
      // there's no playback video yet. Keep a liveRef so End live ends the stream.
      liveRef.current = { streamId: s.id, handle: { previewUrl: null, stop: async () => {} } };
      await api.post(`/streams/${s.id}/live`, {}).catch(() => {});
      setPhase("live");
    } catch (e) {
      // Clean up anything half-created so no stream is left stuck "starting".
      const live = liveRef.current;
      liveRef.current = null;
      setPreviewUrl(null);
      setPublishing(false);
      if (live) await live.handle.stop().catch(() => {});
      if (createdId) await api.post(`/streams/${createdId}/end`, {}).catch(() => {});
      setErrorMsg(
        e instanceof Error && e.message === "camera"
          ? "We couldn't start your camera. Check camera and mic permissions, then try again."
          : e instanceof Error && e.message === "timeout"
            ? "Couldn't connect to the live server in time. Check your connection and try again."
            : "Something went wrong going live. Please try again."
      );
      setPhase("error");
    }
  };

  const endLive = async () => {
    const live = liveRef.current;
    liveRef.current = null;
    setPreviewUrl(null);
    setPublishing(false);
    setPhase("idle");
    if (live) {
      await live.handle.stop().catch(() => {});
      await api.post(`/streams/${live.streamId}/end`, {}).catch(() => {});
    }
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
          and uses BroadcastPreview below). Held while the native broadcaster
          preview isn't up; released when we leave. */}
      <View className="absolute inset-0">
        <LiveCameraPreview active={previewUrl === null} />
      </View>

      {/* Live local camera (native broadcaster) covers everything once up */}
      <View className="absolute inset-0">
        <BroadcastPreview url={previewUrl} />
      </View>

      {/* 3-2-1 countdown before we actually connect */}
      {phase === "countdown" && <Countdown from={3} onDone={beginBroadcast} />}

      {/* Connecting spinner (brief, after the countdown while the publisher links up) */}
      {phase === "connecting" && (
        <View className="absolute inset-0 items-center justify-center bg-black/40" pointerEvents="none">
          <ActivityIndicator color="#ffffff" />
          <Text className="text-white/80 mt-3 font-medium">Connecting…</Text>
        </View>
      )}

      {/* Header */}
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} className="bg-black/40 rounded-full w-9 h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel={isLive ? "End live and close" : "Close"} onPress={isLive ? endLive : () => router.back()}>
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
        {setup && (
          <View className="items-center pb-1">
            <CreateModeSwitcher active="live" onDark />
          </View>
        )}
        {setup && (
          <>
            <View className="bg-foreground/10 border border-white/15 rounded-2xl px-4 h-12 justify-center">
              <TextInput
                className="text-white"
                placeholder="Add a title for your stream…"
                placeholderTextColor="rgba(255,255,255,0.5)"
                value={title}
                onChangeText={setTitle}
                returnKeyType="done"
                onSubmitEditing={startCountdown}
                keyboardAppearance="dark"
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

        {phase === "error" && errorMsg && (
          <View className="bg-danger/20 border border-danger/40 rounded-2xl px-4 py-3">
            <Text className="text-white text-sm">{errorMsg}</Text>
          </View>
        )}

        {isLive && !env.apiConfigured && (
          <Text className="text-white/60 text-xs text-center">
            {"Demo mode — your stream isn't being published."}
          </Text>
        )}

        {isLive && env.apiConfigured && !publishing && (
          <Text className="text-white/60 text-xs text-center">
            {"You're live — viewers can chat and send gifts. Streaming your camera to viewers isn't available on this device yet."}
          </Text>
        )}

        <Pressable
          className="rounded-full py-4 items-center"
          style={{
            backgroundColor: isLive ? "#e5484d" : colors.brand.bright,
            opacity: isLive ? 1 : working || !hasTitle ? 0.5 : 1,
          }}
          disabled={isLive ? false : working || !hasTitle}
          accessibilityRole="button"
          accessibilityState={{ disabled: isLive ? false : working || !hasTitle }}
          accessibilityLabel={isLive ? "End live" : "Go live"}
          onPress={isLive ? endLive : startCountdown}
        >
          <Text className="font-bold text-base" style={{ color: isLive ? "#ffffff" : colors.brand.deep }}>
            {isLive ? "End live" : working ? "Starting…" : "Go live"}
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
