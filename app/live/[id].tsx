import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View, KeyboardAvoidingView, Platform, type GestureResponderEvent } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import * as Linking from "expo-linking";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StreamStage, StreamHostRow, StreamVideo } from "@/features/live/StreamStage";
import { LiveChat } from "@/features/live/LiveChat";
import { FloatingHearts } from "@/features/live/FloatingHearts";
import { ActionRail } from "@/components/ActionRail";
import { ShareButton } from "@/components/ShareButton";
import { HeartButton } from "@/features/feed/HeartButton";
import { useGiveSwoop } from "@/features/give/GiveTransition";
import { useLiveChat } from "@/features/live/useLiveChat";
import { useReactions } from "@/features/live/useReactions";
import { useStream } from "@/features/live/useStream";
import { env } from "@/lib/env";

export default function LiveRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const streamId = id ?? "live";
  const insets = useSafeAreaInsets();
  const { messages, viewers: liveViewers, send } = useLiveChat(streamId);
  const { stream, loading, error } = useStream(streamId);
  // Prefer the realtime presence count once we have it; fall back to the
  // stream's reported viewers.
  const viewers = liveViewers || (stream?.viewers ?? 0);
  // Stream reactions are a local tally (no per-post persistence for a live room).
  const give = useGiveSwoop();
  const [liked, setLiked] = useState(false);
  const [reactions, setReactions] = useState(env.sampleContent ? 1240 : 0);
  // Floating hearts: optimistic locally + realtime hop to other viewers.
  const { hearts, react: sendHeart, remove: removeHeart } = useReactions(streamId);
  const react = () => {
    setReactions((n) => n + 1);
    setLiked(true);
    sendHeart();
  };

  if (!stream) {
    return (
      <View className="flex-1 bg-black items-center justify-center px-8 gap-4">
        {loading ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <>
            <Text className="text-white font-semibold text-lg text-center">{error === "signin" ? "Sign in to watch this stream" : "This stream isn't available"}</Text>
            <Pressable
              className="px-6 py-2.5 rounded-full border border-white/20"
              accessibilityRole="button"
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
            >
              <Text className="text-white font-semibold">Close</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  const onGive = (e: GestureResponderEvent) => {
    if (stream.campaignId) give(`/give/${stream.campaignId}?stream=${streamId}`, e.nativeEvent.pageX, e.nativeEvent.pageY);
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-black"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Full-screen live video, behind every overlay */}
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
        <StreamVideo stream={stream} />
      </View>

      {/* Top overlay row sits under the notch */}
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 4 }}>
        <StreamStage stream={stream} viewers={viewers} />
      </View>

      {/* Tap the video to send a heart (Instagram-style). Sits above the video
          but below the action rail + bottom cluster, which paint over it. */}
      <Pressable className="flex-1" onPress={react} accessibilityRole="button" accessibilityLabel="Send a heart" />

      {/* Floating reaction hearts, rising near the action rail */}
      <FloatingHearts hearts={hearts} onDone={removeHeart} bottom={insets.bottom + 150} />

      {/* Right-side action rail */}
      <View className="absolute right-3" style={{ bottom: insets.bottom + 180 }}>
        <ActionRail
          actions={[
            // Give appears whenever this stream is raising for a campaign — tapping
            // opens the in-app give flow (with a swoop from the button).
            ...(stream.campaignId
              ? [{ key: "give", icon: "give" as const, label: "Give", gold: true, onPress: onGive }]
              : []),
            { key: "like", node: <HeartButton liked={liked} count={reactions} onPress={react} size={30} vertical color="#ffffff" /> },
            { key: "comment", icon: "comment", count: messages.length },
            {
              key: "share",
              node: (
                <ShareButton
                  link={Linking.createURL(`live/${streamId}`)}
                  title={`${stream.host?.name ?? "Live"} on Kingdom Seed`}
                  color="#ffffff"
                  size={30}
                  label
                />
              ),
            },
          ]}
        />
      </View>

      {/* Bottom cluster: host + chat + input */}
      <View style={{ paddingBottom: insets.bottom + 8 }}>
        <View className="px-3 pb-2">
          <StreamHostRow stream={stream} />
        </View>
        <LiveChat messages={messages} onSend={send} />
      </View>
    </KeyboardAvoidingView>
  );
}
