/**
 * Kingdom Seed Assistant — a mobile port of beui.dev's "Chat App" agent
 * workspace, reshaped for a giving app. A connection header, a scrolling
 * thread of streamed replies, a short "what I did" plan, inline campaign
 * action cards, and follow-up chips, over a prompt input. The brain is a
 * local script (src/features/assistant/engine.ts) — no backend AI yet, so a
 * banner says so. Honours light/dark and reduce-motion.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from "react-native";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { money } from "@/lib/format";
import { env } from "@/lib/env";
import { sampleCampaign } from "@/features/give/sampleCampaigns";
import { RunCard } from "@/features/assistant/RunCard";
import { PartnerCard } from "@/features/assistant/PartnerCard";
import { SettingsCard } from "@/features/assistant/SettingsCard";
import { WelcomeHero } from "@/features/assistant/WelcomeHero";
import { GREETING, STARTERS, reply, uid, type Block, type Message, type Step } from "@/features/assistant/engine";

const GREEN = colors.brand.bright;

/* ---------------------------------------------------------------- bubbles */
// beUI message-bubble look: round corners with a tail — the bottom corner on
// the sender's own side tightens — and the surface pops out of that corner on
// arrival. Solid (accent) for you, soft (card) for the assistant.
const ROUND = 18;
const TIGHT = 6;
const BUBBLE_POP = { stiffness: 520, damping: 27, mass: 0.52 } as const;

function bubbleRadii(mine: boolean) {
  return mine
    ? { borderTopLeftRadius: ROUND, borderBottomLeftRadius: ROUND, borderTopRightRadius: ROUND, borderBottomRightRadius: TIGHT }
    : { borderTopRightRadius: ROUND, borderBottomRightRadius: ROUND, borderTopLeftRadius: ROUND, borderBottomLeftRadius: TIGHT };
}

function ChatBubble({ mine, tc, animateIn = false, children }: { mine: boolean; tc: ReturnType<typeof useThemeColors>; animateIn?: boolean; children: ReactNode }) {
  const reduce = useReducedMotion();
  const pop = animateIn && !reduce;
  const scale = useSharedValue(pop ? 0.92 : 1);
  const surfaceOp = useSharedValue(pop ? 0 : 1);
  const contentOp = useSharedValue(pop ? 0 : 1);
  useEffect(() => {
    if (!pop) return;
    scale.value = withSpring(1, BUBBLE_POP);
    surfaceOp.value = withTiming(1, { duration: 120 });
    contentOp.value = withDelay(40, withTiming(1, { duration: 120 }));
  }, []);
  const r = bubbleRadii(mine);
  const surfaceStyle = useAnimatedStyle(() => ({ opacity: surfaceOp.value, transform: [{ scale: scale.value }] }));
  const contentStyle = useAnimatedStyle(() => ({ opacity: contentOp.value }));
  return (
    <View style={[{ maxWidth: 300, minWidth: 36, paddingHorizontal: 14, paddingVertical: 10, alignSelf: mine ? "flex-end" : "flex-start" }, r]}>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, r, { backgroundColor: mine ? GREEN : tc.card, transformOrigin: mine ? "100% 100%" : "0% 100%" }, surfaceStyle]}
      />
      <Animated.View style={contentStyle}>{children}</Animated.View>
    </View>
  );
}

/* ----------------------------------------------------------------- typing */

function Dot({ i, color }: { i: number; color: string }) {
  const lift = useSharedValue(0);
  useEffect(() => {
    lift.value = withDelay(
      i * 140,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 280, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 280, easing: Easing.in(Easing.quad) }),
        ),
        -1,
      ),
    );
  }, [i]);
  const style = useAnimatedStyle(() => ({ opacity: 0.4 + 0.6 * lift.value, transform: [{ translateY: -3 * lift.value }] }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }, style]} />;
}

function Typing({ tc }: { tc: ReturnType<typeof useThemeColors> }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 16, marginTop: 10 }}>
      <AssistantAvatar />
      <ChatBubble mine={false} tc={tc} animateIn>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 12 }}>
          <Dot i={0} color={tc.muted} />
          <Dot i={1} color={tc.muted} />
          <Dot i={2} color={tc.muted} />
        </View>
      </ChatBubble>
    </View>
  );
}

function AssistantAvatar() {
  return (
    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" }}>
      <AppIcon name="sparkles" size={15} color={colors.brand.deep} filled />
    </View>
  );
}

/* ------------------------------------------------------------ text (typed) */

function TypeText({ text, color, onTick }: { text: string; color: string; onTick: () => void }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (reduce) return;
    let cur = 0;
    const id = setInterval(() => {
      cur += 2;
      setN(Math.min(cur, text.length));
      onTick();
      if (cur >= text.length) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [text, reduce]);
  return <Text style={{ color, fontSize: 15, lineHeight: 22 }}>{text.slice(0, n)}</Text>;
}

/* -------------------------------------------------------------- plan steps */

function PlanCard({ title, steps, tc, onTick }: { title: string; steps: Step[]; tc: ReturnType<typeof useThemeColors>; onTick: () => void }) {
  const reduce = useReducedMotion();
  const [done, setDone] = useState(reduce ? steps.length : 0);
  useEffect(() => {
    if (reduce) return;
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setDone(i);
      onTick();
      if (i >= steps.length) clearInterval(id);
    }, 420);
    return () => clearInterval(id);
  }, []);
  return (
    <View style={{ backgroundColor: tc.card, borderRadius: 14, borderWidth: 1, borderColor: tc.border, padding: 14, gap: 10, maxWidth: 320 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <AppIcon name="sparkles" size={14} color={tc.muted} />
        <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 13 }}>{title}</Text>
        <Text style={{ color: tc.muted, fontSize: 12, marginLeft: "auto" }}>{Math.min(done, steps.length)}/{steps.length}</Text>
      </View>
      {steps.map((s, i) => {
        const isDone = i < done;
        return (
          <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {isDone ? (
              <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" }}>
                <AppIcon name="check" size={12} color={colors.brand.deep} />
              </View>
            ) : (
              <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: tc.border, borderStyle: "dashed" }} />
            )}
            <Text style={{ color: isDone ? tc.foreground : tc.muted, fontSize: 13, flex: 1 }}>{s.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

/* --------------------------------------------------------- campaign action */

function CampaignCard({ id, reason, tc }: { id: string; reason: string; tc: ReturnType<typeof useThemeColors> }) {
  const c = sampleCampaign(id);
  const pct = Math.min(1, c.raised / c.goal);
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      style={{ backgroundColor: tc.card, borderRadius: 16, borderWidth: 1, borderColor: tc.border, overflow: "hidden", maxWidth: 320 }}
    >
      <View style={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ backgroundColor: GREEN + "22", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text style={{ color: GREEN, fontSize: 11, fontWeight: "700" }}>Suggested campaign</Text>
          </View>
        </View>
        <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 16 }}>{c.title}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Text style={{ color: tc.muted, fontSize: 12 }} numberOfLines={1}>
            {c.charity.name}
          </Text>
          {c.charity.verified ? <VerifiedBadge size={12} /> : null}
        </View>
        <Text style={{ color: tc.muted, fontSize: 13, lineHeight: 19 }}>{reason}</Text>
        {/* Progress */}
        <View style={{ gap: 6, marginTop: 2 }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: tc.border, overflow: "hidden" }}>
            <View style={{ width: `${pct * 100}%`, height: "100%", backgroundColor: GREEN }} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: tc.foreground, fontSize: 12, fontWeight: "600" }}>
              {money(c.raised, c.currency)} raised
            </Text>
            <Text style={{ color: tc.muted, fontSize: 12 }}>
              {Math.round(pct * 100)}% of {money(c.goal, c.currency)}
            </Text>
          </View>
        </View>
      </View>
      <Pressable
        onPress={() => router.push(`/give/${id}`)}
        style={{ backgroundColor: colors.gold.DEFAULT, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12 }}
      >
        <AppIcon name="heart" size={15} color={colors.brand.deep} filled />
        <Text style={{ color: colors.brand.deep, fontWeight: "800" }}>Give to this campaign</Text>
      </Pressable>
    </Animated.View>
  );
}

/* ---------------------------------------------------------------- message */

function BlockView({
  block,
  tc,
  onChip,
  onTick,
}: {
  block: Block;
  tc: ReturnType<typeof useThemeColors>;
  onChip: (t: string) => void;
  onTick: () => void;
}) {
  if (block.type === "text")
    return (
      <ChatBubble mine={false} tc={tc} animateIn>
        <TypeText text={block.text} color={tc.foreground} onTick={onTick} />
      </ChatBubble>
    );
  if (block.type === "plan") return <PlanCard title={block.title} steps={block.steps} tc={tc} onTick={onTick} />;
  if (block.type === "run") return <RunCard title={block.title} steps={block.steps} campaignId={block.campaignId} amount={block.amount} tc={tc} onTick={onTick} />;
  if (block.type === "partner") return <PartnerCard campaignId={block.campaignId} tiers={block.tiers} tc={tc} onTick={onTick} />;
  if (block.type === "settings") return <SettingsCard tc={tc} />;
  if (block.type === "campaign") return <CampaignCard id={block.id} reason={block.reason} tc={tc} />;
  if (block.type === "chips")
    return (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, maxWidth: 340 }}>
        {block.items.map((t) => (
          <Pressable
            key={t}
            onPress={() => onChip(t)}
            style={{ borderWidth: 1, borderColor: tc.border, backgroundColor: tc.background, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}
          >
            <Text style={{ color: tc.foreground, fontSize: 13, fontWeight: "600" }}>{t}</Text>
          </Pressable>
        ))}
      </View>
    );
  return null;
}

function MessageView({
  message,
  tc,
  onChip,
  onTick,
}: {
  message: Message;
  tc: ReturnType<typeof useThemeColors>;
  onChip: (t: string) => void;
  onTick: () => void;
}) {
  const mine = message.role === "user";
  if (mine)
    return (
      <View style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <ChatBubble mine tc={tc} animateIn>
          <Text style={{ color: colors.brand.deep, fontSize: 15, lineHeight: 22, fontWeight: "500" }}>
            {message.blocks[0].type === "text" ? message.blocks[0].text : ""}
          </Text>
        </ChatBubble>
      </View>
    );
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 16, marginTop: 12 }}>
      <AssistantAvatar />
      <View style={{ gap: 8, flex: 1 }}>
        {message.blocks.map((b, i) => (
          <BlockView key={i} block={b} tc={tc} onChip={onChip} onTick={onTick} />
        ))}
      </View>
    </View>
  );
}

/* ----------------------------------------------------------------- screen */

/**
 * The assistant is scripted: it suggests sample campaigns and "confirms" gifts
 * that never happen. Live builds don't link here and don't show it.
 */
export default function Assistant() {
  return env.sampleContent ? <DemoAssistant /> : <Redirect href="/(tabs)" />;
}

function DemoAssistant() {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const scroller = useRef<ScrollView>(null);
  const toEnd = () => requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: true }));

  useEffect(() => {
    toEnd();
  }, [messages, typing]);

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || typing) return;
    setDraft("");
    setMessages((m) => [...m, { id: uid(), role: "user", blocks: [{ type: "text", text }] }]);
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMessages((m) => [...m, reply(text)]);
    }, 650);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: tc.background, paddingTop: insets.top }}>
      {/* Connection header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, height: 56, borderBottomWidth: 1, borderBottomColor: tc.border }}>
        <Pressable hitSlop={8} onPress={() => router.back()} style={{ padding: 4 }} accessibilityRole="button" accessibilityLabel="Back">
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <AssistantAvatar />
        <View style={{ flex: 1 }}>
          <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 15 }}>Kingdom Seed Assistant</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: GREEN }} />
            <Text style={{ color: tc.muted, fontSize: 12 }}>Online · here to help you give</Text>
          </View>
        </View>
        <Pressable hitSlop={8} onPress={() => setMessages([GREETING])} style={{ padding: 6 }}>
          <Text style={{ color: tc.muted, fontSize: 13, fontWeight: "600" }}>Reset</Text>
        </Pressable>
      </View>

      {/* Demo notice */}
      <View style={{ backgroundColor: tc.card, paddingHorizontal: 16, paddingVertical: 6 }}>
        <Text style={{ color: tc.muted, fontSize: 11, textAlign: "center" }}>
          Demo assistant — scripted replies, not yet connected to a live model.
        </Text>
      </View>

      <ScrollView ref={scroller} contentContainerStyle={{ paddingBottom: 16, paddingTop: 4 }} keyboardShouldPersistTaps="handled" onContentSizeChange={toEnd}>
        {messages.length === 1 && !typing ? (
          <WelcomeHero
            subtitle="Find a cause to support, learn how giving works, or pray together."
            chips={STARTERS}
            onChip={send}
            tc={tc}
          />
        ) : (
          // The hero stands in for the greeting, so skip it once the thread starts.
          messages.slice(1).map((m) => <MessageView key={m.id} message={m} tc={tc} onChip={send} onTick={toEnd} />)
        )}
        {typing ? <Typing tc={tc} /> : null}
      </ScrollView>

      {/* Prompt input */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 10,
          paddingHorizontal: 12,
          paddingTop: 8,
          paddingBottom: insets.bottom + 8,
          borderTopWidth: 1,
          borderTopColor: tc.border,
        }}
      >
        <View style={{ flex: 1, backgroundColor: tc.card, borderRadius: 22, borderWidth: 1, borderColor: tc.border, paddingHorizontal: 16, paddingVertical: Platform.OS === "ios" ? 10 : 4, justifyContent: "center", minHeight: 44 }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Ask about giving, or share what's on your heart…"
            placeholderTextColor={tc.muted}
            keyboardAppearance={scheme}
            style={{ color: tc.foreground, fontSize: 15, maxHeight: 100 }}
            multiline
            onSubmitEditing={() => send(draft)}
            returnKeyType="send"
            blurOnSubmit
          />
        </View>
        <Pressable
          onPress={() => send(draft)}
          disabled={!draft.trim() || typing}
          accessibilityRole="button"
          accessibilityLabel="Send"
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: draft.trim() && !typing ? GREEN : tc.border,
          }}
        >
          <AppIcon name="send" size={20} color={draft.trim() && !typing ? colors.brand.deep : tc.muted} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
