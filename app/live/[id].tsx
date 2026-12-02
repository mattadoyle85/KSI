import { View, KeyboardAvoidingView, Platform } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StreamStage, StreamHostRow } from "@/features/live/StreamStage";
import { LiveChat } from "@/features/live/LiveChat";
import { ActionRail } from "@/components/ActionRail";
import { useLiveChat } from "@/features/live/useLiveChat";
import { sampleStream } from "@/features/live/sampleLive";

export default function LiveRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const streamId = id ?? "live";
  const insets = useSafeAreaInsets();
  const { messages, viewers, send } = useLiveChat(streamId);
  const stream = sampleStream(streamId);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-black"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Video stage fills the screen; top row sits under the notch */}
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 4 }}>
        <StreamStage stream={stream} viewers={viewers} />
      </View>

      <View className="flex-1" />

      {/* Right-side action rail */}
      <View className="absolute right-3" style={{ bottom: insets.bottom + 180 }}>
        <ActionRail
          actions={[
            { key: "give", icon: "give", label: "Give", gold: true },
            { key: "like", icon: "heart", count: 1240, active: true },
            { key: "comment", icon: "comment", count: messages.length },
            { key: "share", icon: "share", label: "Share" },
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
