/**
 * Agent-run card — a giving-flavoured adaptation of beUI Pro's native-agent-run
 * screen (via the beui-pro MCP), rebuilt on NativeWind. When the assistant
 * prepares a gift it shows the run as it happens: a short list of steps that
 * check off one by one with a spinner on the active one and a running bar along
 * the bottom, then a hold-to-give control to confirm — the same press-and-hold
 * as beUI's tool-approval, so a stray tap can't send a gift. Honours
 * reduce-motion. The code-diff / test-output parts of agent-run have no analog
 * in a giving app, so they're left out.
 */
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors, type ThemeColors } from "@/theme/useTheme";
import { money } from "@/lib/format";
import { sampleCampaign } from "@/features/give/sampleCampaigns";

const GREEN = colors.brand.bright;
const EASE_OUT = Easing.out(Easing.cubic);
const PRESS = { stiffness: 500, damping: 30, mass: 0.6 } as const;

/* ------------------------------------------------------------- primitives */

/** A rotating ring for the active step. */
function Spinner({ size = 16, tc }: { size?: number; tc: ThemeColors }) {
  const reduce = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    turn.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(turn);
  }, [reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));
  return (
    <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: tc.border, borderTopColor: GREEN }, style]} />
  );
}

/** A thin bar that slides along the card's bottom edge while the run works. */
function RunningBar({ tc }: { tc: ThemeColors }) {
  const reduce = useReducedMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduce || w === 0) return;
    x.value = 0;
    x.value = withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }), -1, false);
    return () => cancelAnimation(x);
  }, [reduce, w]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -w * 0.35 + x.value * w * 1.35 }] }));
  return (
    <View pointerEvents="none" style={styles.bar} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, width: "35%", backgroundColor: GREEN }, reduce ? { opacity: 0.4 } : style]} />
    </View>
  );
}

/**
 * Press and hold to confirm. A fill sweeps across while held and drains back if
 * you let go early; holding to the end fires onConfirm.
 */
export function HoldToGive({ label, holdLabel, bg, fg, duration = 650, onConfirm }: {
  label: string;
  holdLabel: string;
  bg: string;
  fg: string;
  duration?: number;
  onConfirm: () => void;
}) {
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);
  const scale = useSharedValue(1);
  const [phase, setPhase] = useState<"idle" | "holding" | "short">("idle");
  const confirmed = useRef(false);
  const shortTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(shortTimer.current), []);

  const confirm = () => {
    if (confirmed.current) return;
    confirmed.current = true;
    onConfirm();
  };

  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Press and hold to confirm"
      accessibilityActions={[{ name: "activate" }]}
      onAccessibilityAction={confirm}
      onPressIn={() => {
        confirmed.current = false;
        clearTimeout(shortTimer.current);
        setPhase("holding");
        if (!reduce) scale.value = withSpring(0.97, PRESS);
        progress.value = withTiming(1, { duration: reduce ? 140 : duration, easing: Easing.linear }, (finished) => {
          if (finished) scheduleOnRN(confirm);
        });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, PRESS);
        if (confirmed.current) {
          setPhase("idle");
          return;
        }
        cancelAnimation(progress);
        progress.value = withTiming(0, { duration: 220, easing: EASE_OUT });
        setPhase("short");
        shortTimer.current = setTimeout(() => setPhase("idle"), 1600);
      }}
    >
      <Animated.View style={[styles.hold, { backgroundColor: bg }, pressStyle]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#ffffff", opacity: 0.28, transformOrigin: "0% 50%" }, fillStyle]} />
        <Text style={{ color: fg, fontWeight: "800", fontSize: 15 }}>
          {phase === "holding" ? holdLabel : phase === "short" ? "Keep holding to give" : label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/* --------------------------------------------------------------- run card */

export function RunCard({ title, steps, campaignId, amount, tc, onTick }: {
  title: string;
  steps: string[];
  campaignId: string;
  amount: number;
  tc: ThemeColors;
  onTick: () => void;
}) {
  const reduce = useReducedMotion();
  const c = sampleCampaign(campaignId);
  const [done, setDone] = useState(reduce ? steps.length : 0);
  const [confirmed, setConfirmed] = useState(false);
  const running = done < steps.length;

  useEffect(() => {
    if (reduce) return;
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setDone(i);
      onTick();
      if (i >= steps.length) clearInterval(id);
    }, 620);
    return () => clearInterval(id);
  }, []);

  const statusLabel = confirmed ? "Confirmed" : running ? "Preparing" : "Ready to give";
  const statusColor = confirmed ? GREEN : running ? tc.muted : GREEN;

  return (
    <View style={{ backgroundColor: tc.card, borderRadius: 16, borderWidth: 1, borderColor: tc.border, overflow: "hidden", maxWidth: 320 }}>
      <View style={{ padding: 14, gap: 12 }}>
        {/* Header */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <AppIcon name="sparkles" size={14} color={tc.muted} />
          <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 13, flex: 1 }} numberOfLines={1}>{title}</Text>
          <Text style={{ color: statusColor, fontSize: 12, fontWeight: "600" }}>{statusLabel}</Text>
        </View>

        {/* Steps */}
        <View style={{ gap: 9 }}>
          {steps.map((label, i) => {
            const isDone = i < done;
            const isActive = i === done && running;
            return (
              <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                {isDone ? (
                  <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" }}>
                    <AppIcon name="check" size={12} color={colors.brand.deep} />
                  </View>
                ) : isActive ? (
                  <View style={{ width: 18, height: 18, alignItems: "center", justifyContent: "center" }}>
                    <Spinner size={16} tc={tc} />
                  </View>
                ) : (
                  <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: tc.border, borderStyle: "dashed" }} />
                )}
                <Text style={{ color: isDone || isActive ? tc.foreground : tc.muted, fontSize: 13, flex: 1 }}>{label}</Text>
              </View>
            );
          })}
        </View>

        {/* Confirmed result, or the hold-to-give control once ready */}
        {confirmed ? (
          <View style={{ backgroundColor: GREEN + "1f", borderRadius: 12, padding: 12, gap: 8 }}>
            <Text style={{ color: tc.foreground, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>
              Your {money(amount, c.currency)} gift to {c.title} is on its way — thank you.
            </Text>
            <Pressable onPress={() => router.push(`/give/${campaignId}`)} hitSlop={6}>
              <Text style={{ color: GREEN, fontSize: 13, fontWeight: "700" }}>Open the campaign ›</Text>
            </Pressable>
          </View>
        ) : !running ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: tc.muted, fontSize: 12 }} numberOfLines={1}>{c.title}</Text>
              <Text style={{ color: tc.foreground, fontSize: 13, fontWeight: "700" }}>{money(amount, c.currency)}</Text>
            </View>
            <HoldToGive
              label={`Hold to give ${money(amount, c.currency)}`}
              holdLabel="Keep holding…"
              bg={colors.gold.DEFAULT}
              fg={colors.brand.deep}
              onConfirm={() => setConfirmed(true)}
            />
            <Text style={{ color: tc.muted, fontSize: 11, textAlign: "center" }}>Nothing is sent until you hold to confirm.</Text>
          </View>
        ) : null}
      </View>
      {running ? <RunningBar tc={tc} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, height: 2, overflow: "hidden" },
  hold: { minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
