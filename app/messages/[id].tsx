/**
 * A direct-message thread. Your messages sit right in the accent green, theirs
 * left in a card bubble (beUI-style tail on the bottom corner). A composer at
 * the bottom appends to the in-memory store. No backend yet.
 */
import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { useThread } from "@/features/messages/useMessages";
import type { DMMessage } from "@/features/messages/sample";

const GREEN = colors.brand.bright;
const ROUND = 18;
const TIGHT = 6;

/** A single pulsing dot in the typing indicator. */
function Dot({ delay, color }: { delay: number; color: string }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 380 }), withTiming(0, { duration: 380 })), -1, false));
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: 0.3 + v.value * 0.7, transform: [{ translateY: -2 * v.value }] }));
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }, style]} />;
}

/** "They're typing" bubble, left-aligned like an incoming message. */
function TypingBubble({ tc }: { tc: ReturnType<typeof useThemeColors> }) {
  return (
    <View style={{ alignItems: "flex-start", marginTop: 4, paddingHorizontal: 12 }}>
      <View style={{ flexDirection: "row", gap: 4, backgroundColor: tc.card, paddingHorizontal: 14, paddingVertical: 11, borderTopLeftRadius: ROUND, borderTopRightRadius: ROUND, borderBottomRightRadius: ROUND, borderBottomLeftRadius: TIGHT }}>
        <Dot delay={0} color={tc.muted} />
        <Dot delay={150} color={tc.muted} />
        <Dot delay={300} color={tc.muted} />
      </View>
    </View>
  );
}

function Bubble({ m, tc }: { m: DMMessage; tc: ReturnType<typeof useThemeColors> }) {
  const mine = m.from === "me";
  const radii = mine
    ? { borderTopLeftRadius: ROUND, borderBottomLeftRadius: ROUND, borderTopRightRadius: ROUND, borderBottomRightRadius: TIGHT }
    : { borderTopRightRadius: ROUND, borderBottomRightRadius: ROUND, borderTopLeftRadius: ROUND, borderBottomLeftRadius: TIGHT };
  return (
    <View style={{ alignItems: mine ? "flex-end" : "flex-start", marginTop: 4, paddingHorizontal: 12 }}>
      <View style={[{ maxWidth: "80%", paddingHorizontal: 14, paddingVertical: 9, backgroundColor: mine ? GREEN : tc.card }, radii]}>
        <Text style={{ color: mine ? colors.brand.deep : tc.foreground, fontSize: 15, lineHeight: 21, fontWeight: mine ? "500" : "400" }}>{m.text}</Text>
      </View>
    </View>
  );
}

export default function DMThread() {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { convo, messages, send, seen, typing, notifyTyping } = useThread(id ?? "");
  const [text, setText] = useState("");
  const scroller = useRef<ScrollView>(null);
  const toEnd = () => requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: true }));

  useEffect(() => { toEnd(); }, [messages.length, typing]);

  const lastIsMine = messages.length > 0 && messages[messages.length - 1].from === "me";

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    send(body);
  };

  if (!convo) {
    return (
      <View className="flex-1 bg-background items-center justify-center" style={{ paddingTop: insets.top }}>
        <Text className="text-muted">Conversation not found.</Text>
        <Pressable className="mt-3" onPress={() => router.replace("/messages")}><Text style={{ color: GREEN, fontWeight: "600" }}>Back to inbox</Text></Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center gap-3 px-3 h-14 border-b border-border">
        <Pressable hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace("/messages"))} className="p-1" accessibilityRole="button" accessibilityLabel="Back">
          <AppIcon name="back" size={26} color={tc.foreground} />
        </Pressable>
        <Pressable className="flex-row items-center gap-3 flex-1" onPress={() => router.push(`/u/${convo.user.id}`)}>
          <Avatar author={convo.user} size={36} ring="none" />
          <View>
            <View className="flex-row items-center gap-1">
              <Text style={{ color: tc.foreground, fontSize: 15, fontWeight: "700" }} numberOfLines={1}>{convo.user.name}</Text>
              {convo.user.verified ? <VerifiedBadge size={13} /> : null}
            </View>
            {convo.online ? <Text style={{ color: tc.muted, fontSize: 12 }}>Active now</Text> : null}
          </View>
        </Pressable>
      </View>

      <ScrollView ref={scroller} contentContainerStyle={{ paddingVertical: 10 }} showsVerticalScrollIndicator={false} onContentSizeChange={toEnd} keyboardShouldPersistTaps="handled">
        {messages.map((m) => <Bubble key={m.id} m={m} tc={tc} />)}
        {lastIsMine && seen && !typing ? (
          <Text style={{ alignSelf: "flex-end", color: tc.muted, fontSize: 11, marginTop: 3, marginRight: 14 }}>Seen</Text>
        ) : null}
        {typing ? <TypingBubble tc={tc} /> : null}
      </ScrollView>

      {/* Composer */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingTop: 6, paddingBottom: insets.bottom + 8, borderTopWidth: 1, borderTopColor: tc.border }}>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: tc.foreground + "0d", borderWidth: 1, borderColor: tc.border, borderRadius: 22, paddingHorizontal: 16, minHeight: 44 }}>
          <TextInput
            value={text}
            onChangeText={(t) => {
              setText(t);
              notifyTyping();
            }}
            placeholder="Message…"
            placeholderTextColor={tc.muted}
            keyboardAppearance={scheme}
            style={{ flex: 1, color: tc.foreground, fontSize: 15, paddingVertical: Platform.OS === "web" ? 10 : 0 }}
            onSubmitEditing={submit}
            returnKeyType="send"
            multiline
          />
        </View>
        <Pressable
          onPress={submit}
          disabled={!text.trim()}
          accessibilityRole="button"
          accessibilityLabel="Send"
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: text.trim() ? GREEN : tc.border }}
        >
          <AppIcon name="send" size={20} color={text.trim() ? colors.brand.deep : tc.muted} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
