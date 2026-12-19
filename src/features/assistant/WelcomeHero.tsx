/**
 * Assistant welcome hero — an on-brand adaptation of beUI Pro's
 * native-welcome-screen (via the beui-pro MCP), rebuilt on NativeWind. Its
 * composition — a logo with things popping in around it in a ring, a headline
 * that cascades in, and a couple of ways in — reshaped for a faith/giving app:
 * the Kingdom Seed mark with warm KSI icons (heart, sparkles, gift…) ringing in
 * around it instead of cartoon mascots, a cascading greeting, and the starter
 * chips as the ways in. Shown only on a fresh thread. Honours reduce-motion.
 */
import { useEffect, useState } from "react";
import { Image, Pressable, Text, View, type LayoutRectangle } from "react-native";
import Animated, {
  Easing,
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
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import type { ThemeColors } from "@/theme/useTheme";

const GREEN = colors.brand.bright;
const SWAP = { stiffness: 460, damping: 24, mass: 0.6 } as const;
const EASE = Easing.out(Easing.cubic);

// Warm KSI icons that ring the logo, with where each sits as fractions of the stage.
const RING: { icon: IconName; color: string; x: number; y: number; size: number; filled?: boolean }[] = [
  { icon: "heart", color: colors.danger, x: 0.2, y: 0.16, size: 42, filled: true },
  { icon: "sparkles", color: colors.gold.DEFAULT, x: 0.82, y: 0.12, size: 38, filled: true },
  { icon: "give", color: GREEN, x: 0.08, y: 0.62, size: 44, filled: true },
  { icon: "mail", color: "#5b7cf0", x: 0.9, y: 0.58, size: 40 },
  { icon: "verified", color: colors.gold.DEFAULT, x: 0.74, y: 0.86, size: 34, filled: true },
];

/* --------------------------------------------------------------- ring icon */

function RingIcon({ spec, cx, cy, index, reduce }: { spec: (typeof RING)[number]; cx: number; cy: number; index: number; reduce: boolean }) {
  const pop = useSharedValue(reduce ? 1 : 0);
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    pop.value = withDelay(120 + index * 90, withSpring(1, SWAP));
    bob.value = withDelay(120 + index * 90, withRepeat(withSequence(withTiming(1, { duration: 1500 + index * 120, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1500 + index * 120, easing: Easing.inOut(Easing.sin) })), -1));
  }, [reduce]);
  // Enters from a little toward the centre, then rests at its spot.
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(pop.value * 2, 1),
    transform: [{ scale: 0.3 + 0.7 * pop.value }, { translateY: (bob.value - 0.5) * 6 }],
  }));
  const d = spec.size;
  return (
    <Animated.View style={[{ position: "absolute", left: cx - d / 2, top: cy - d / 2, width: d, height: d, borderRadius: d / 2, alignItems: "center", justifyContent: "center", backgroundColor: spec.color + "26" }, style]}>
      <AppIcon name={spec.icon} size={d * 0.5} color={spec.color} filled={spec.filled} />
    </Animated.View>
  );
}

/* ---------------------------------------------------------- cascade heading */

function Cascade({ text, reduce, tc }: { text: string; reduce: boolean; tc: ThemeColors }) {
  const chars = Array.from(text.replace(/ /g, " "));
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center" }}>
      {chars.map((ch, i) => (
        <CascadeChar key={i} ch={ch} index={i} reduce={reduce} tc={tc} />
      ))}
    </View>
  );
}

function CascadeChar({ ch, index, reduce, tc }: { ch: string; index: number; reduce: boolean; tc: ThemeColors }) {
  const v = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    v.value = withDelay(500 + index * 26, withSpring(1, SWAP));
  }, [reduce]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 16 }] }));
  return (
    <Animated.Text style={[{ fontFamily: "YoungSerif_400Regular", fontSize: 26, color: tc.foreground }, style]}>{ch}</Animated.Text>
  );
}

/* --------------------------------------------------------------------- hero */

export function WelcomeHero({ subtitle, chips, onChip, tc }: { subtitle: string; chips: string[]; onChip: (t: string) => void; tc: ThemeColors }) {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<LayoutRectangle | null>(null);
  const mark = useSharedValue(reduce ? 1 : 0);
  const copy = useSharedValue(reduce ? 1 : 0);

  useEffect(() => {
    if (reduce) return;
    mark.value = withDelay(120 + RING.length * 90, withSpring(1, { ...SWAP, damping: 18 }));
    copy.value = withDelay(900 + RING.length * 90, withTiming(1, { duration: 300, easing: EASE }));
  }, [reduce]);

  const markStyle = useAnimatedStyle(() => ({ opacity: Math.min(mark.value * 2, 1), transform: [{ scale: 0.6 + 0.4 * mark.value }] }));
  const copyStyle = useAnimatedStyle(() => ({ opacity: copy.value, transform: [{ translateY: (1 - copy.value) * 10 }] }));

  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 12, alignItems: "center" }}>
      {/* Ring stage with the mark at its centre */}
      <View style={{ width: "100%", height: 230 }} onLayout={(e) => setStage(e.nativeEvent.layout)}>
        {stage
          ? RING.map((spec, i) => (
              <RingIcon key={i} spec={spec} cx={spec.x * stage.width} cy={spec.y * stage.height} index={i} reduce={reduce} />
            ))
          : null}
        <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
          <Animated.View style={[{ alignItems: "center", gap: 10 }, markStyle]}>
            <Image source={require("../../../assets/icon-ks.png")} style={{ width: 64, height: 64, borderRadius: 16 }} />
            <Text style={{ fontFamily: "YoungSerif_400Regular", fontSize: 24, color: tc.foreground }}>Kingdom Seed</Text>
          </Animated.View>
        </View>
      </View>

      {/* Cascading greeting + subtitle */}
      <Cascade text="What's on your heart?" reduce={reduce} tc={tc} />
      <Animated.View style={[{ alignItems: "center", marginTop: 8, maxWidth: 300 }, copyStyle]}>
        <Text style={{ color: tc.muted, fontSize: 14, lineHeight: 20, textAlign: "center" }}>{subtitle}</Text>
      </Animated.View>

      {/* The ways in */}
      <Animated.View style={[{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 18 }, copyStyle]}>
        {chips.map((t) => (
          <Pressable key={t} onPress={() => onChip(t)} style={{ borderWidth: 1, borderColor: tc.border, backgroundColor: tc.card, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 }}>
            <Text style={{ color: tc.foreground, fontSize: 13, fontWeight: "600" }}>{t}</Text>
          </Pressable>
        ))}
      </Animated.View>
    </View>
  );
}
