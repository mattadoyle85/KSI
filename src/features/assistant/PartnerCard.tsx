/**
 * Monthly-partner card — a giving-first adaptation of beUI Pro's
 * native-paywall-screen (via the beui-pro MCP), rebuilt on NativeWind. KSI
 * keeps no share of gifts, so the SaaS paywall is reframed as "become a monthly
 * giving partner": a foil partner card that sways and catches the light (an SVG
 * gradient + a sweeping sheen, no Skia), segmented monthly-amount tiles with a
 * fill that glides to the one you pick, a few partner benefits, and the same
 * press-and-hold confirm as the gift run. Honours reduce-motion.
 */
import { useEffect, useState } from "react";
import { type LayoutRectangle, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";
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
import { type ThemeColors } from "@/theme/useTheme";
import { money } from "@/lib/format";
import { sampleCampaign } from "@/features/give/sampleCampaigns";
import { HoldToGive } from "@/features/assistant/RunCard";

const GREEN = colors.brand.bright;
const GOLD = colors.gold.DEFAULT;
const LAYOUT = { stiffness: 360, damping: 32, mass: 0.6 } as const;
const PRESS = { stiffness: 500, damping: 30, mass: 0.6 } as const;

const BENEFITS: { icon: IconName; label: string; color: string }[] = [
  { icon: "give", label: "Every cent reaches the cause", color: GREEN },
  { icon: "mail", label: "A note each month on the work", color: "#5b7cf0" },
  { icon: "heart", label: "Your gift renews on its own", color: colors.danger },
  { icon: "check", label: "Pause or change it anytime", color: GOLD },
];

/* ---------------------------------------------------------- the foil card */

function PartnerPass({ charity, value, detail }: { charity: string; value: string; detail: string }) {
  const reduce = useReducedMotion();
  const sway = useSharedValue(0.5);
  const sheen = useSharedValue(0);
  const [w, setW] = useState(0);

  useEffect(() => {
    if (reduce) return;
    sway.value = withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }), -1, true);
    sheen.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.ease) }), -1, false);
  }, [reduce]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { rotateY: `${(sway.value - 0.5) * 12}deg` },
      { rotateX: `${(0.5 - sway.value) * 5}deg` },
    ],
  }));
  const sheenStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -w + sheen.value * w * 2 }, { rotate: "18deg" }] }));

  return (
    <Animated.View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[styles.card, cardStyle]}
    >
      {/* Edge-lit aurora (beUI's paywall look, rebuilt with SVG): a gold light
          pours from the top-right, a green rim from the lower-left and along the
          bottom edge, over a dark field with a faint dot pattern for texture. */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <RadialGradient id="side" cx="0.98" cy="0.04" r="0.95">
            <Stop offset="0" stopColor={GOLD} stopOpacity="0.6" />
            <Stop offset="0.45" stopColor={GOLD} stopOpacity="0.14" />
            <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="rim" cx="-0.05" cy="1.02" r="1">
            <Stop offset="0" stopColor={GREEN} stopOpacity="0.55" />
            <Stop offset="0.5" stopColor={GREEN} stopOpacity="0.12" />
            <Stop offset="1" stopColor={GREEN} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="pool" cx="0.52" cy="0.42" r="0.85">
            <Stop offset="0" stopColor="#1f4538" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#1f4538" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="edge" x1="0" y1="1" x2="0" y2="0.62">
            <Stop offset="0" stopColor={GREEN} stopOpacity="0.55" />
            <Stop offset="1" stopColor={GREEN} stopOpacity="0" />
          </LinearGradient>
          <Pattern id="dots" width="11" height="11" patternUnits="userSpaceOnUse">
            <Circle cx="1" cy="1" r="1" fill="#ffffff" fillOpacity="0.05" />
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="#0a1511" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#pool)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#side)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#rim)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#dots)" />
        <Rect x="0" y="62%" width="100%" height="38%" fill="url(#edge)" />
        <Rect x="0" y="99.3%" width="100%" height="2" fill={GREEN} fillOpacity="0.55" />
      </Svg>
      {/* Sweeping sheen */}
      {!reduce ? (
        <Animated.View pointerEvents="none" style={[styles.sheen, sheenStyle]} />
      ) : null}
      {/* Face */}
      <View style={styles.face}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <AppIcon name="crown" size={18} color={GOLD} filled />
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15, letterSpacing: 3 }}>KINGDOM PARTNER</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
          <View style={{ gap: 2, flex: 1 }}>
            <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>{value}</Text>
            <Text style={{ color: "#fff", fontWeight: "600", fontSize: 15 }} numberOfLines={1}>{charity}</Text>
          </View>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{detail}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

/* --------------------------------------------------------------- tier tiles */

function TierTiles({ tiers, selected, onSelect, tc }: { tiers: number[]; selected: number; onSelect: (n: number) => void; tc: ThemeColors }) {
  const reduce = useReducedMotion();
  const [frames, setFrames] = useState<Record<number, LayoutRectangle>>({});
  const left = useSharedValue(0);
  const width = useSharedValue(0);
  const shown = useSharedValue(0);
  const frame = frames[selected];

  useEffect(() => {
    if (!frame) return;
    if (reduce || shown.value === 0) {
      left.value = frame.x;
      width.value = frame.width;
      shown.value = 1;
      return;
    }
    left.value = withSpring(frame.x, LAYOUT);
    width.value = withSpring(frame.width, LAYOUT);
  }, [frame]);

  const fillStyle = useAnimatedStyle(() => ({ opacity: shown.value, left: left.value, width: width.value }));

  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, bottom: 0, borderRadius: 14, backgroundColor: GREEN }, fillStyle]} />
      {tiers.map((n) => {
        const on = n === selected;
        return (
          <Tile key={n} amount={n} selected={on} reduce={reduce} tc={tc} onSelect={() => onSelect(n)} onFrame={(f) => setFrames((all) => ({ ...all, [n]: f }))} />
        );
      })}
    </View>
  );
}

function Tile({ amount, selected, reduce, tc, onSelect, onFrame }: { amount: number; selected: boolean; reduce: boolean; tc: ThemeColors; onSelect: () => void; onFrame: (f: LayoutRectangle) => void }) {
  const press = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  return (
    <Pressable
      style={{ flex: 1 }}
      onLayout={(e) => onFrame(e.nativeEvent.layout)}
      onPress={onSelect}
      onPressIn={() => { if (!reduce) press.value = withSpring(0.96, PRESS); }}
      onPressOut={() => { press.value = withSpring(1, PRESS); }}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
    >
      <Animated.View style={[{ alignItems: "center", gap: 1, borderRadius: 14, borderWidth: 1, borderColor: tc.border, paddingVertical: 10 }, style]}>
        <Text style={{ color: selected ? colors.brand.deep : tc.foreground, fontWeight: "700", fontSize: 16 }}>{money(amount)}</Text>
        <Text style={{ color: selected ? colors.brand.deep + "b0" : tc.muted, fontSize: 11 }}>/ month</Text>
      </Animated.View>
    </Pressable>
  );
}

/* --------------------------------------------------------------- benefits */

function Benefit({ icon, label, color, delay, reduce, tc }: { icon: IconName; label: string; color: string; delay: number; reduce: boolean; tc: ThemeColors }) {
  const v = useSharedValue(reduce ? 1 : 0);
  const ic = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    v.value = withDelay(delay, withSpring(1, LAYOUT));
    ic.value = withDelay(delay + 60, withSequence(withTiming(1.2, { duration: 140 }), withSpring(1, PRESS)));
  }, []);
  const rowStyle = useAnimatedStyle(() => ({ opacity: Math.min(v.value * 1.4, 1), transform: [{ translateY: (1 - v.value) * 10 }] }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: ic.value }] }));
  return (
    <Animated.View style={[{ width: "50%", flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5, paddingRight: 6 }, rowStyle]}>
      <Animated.View style={[{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: color + "26" }, iconStyle]}>
        <AppIcon name={icon} size={15} color={color} filled={icon === "heart" || icon === "give"} />
      </Animated.View>
      <Text style={{ flex: 1, color: tc.foreground, fontSize: 12, lineHeight: 16, fontWeight: "500" }}>{label}</Text>
    </Animated.View>
  );
}

/* ------------------------------------------------------------- partner card */

export function PartnerCard({ campaignId, tiers, tc, onTick }: { campaignId: string; tiers: number[]; tc: ThemeColors; onTick: () => void }) {
  const c = sampleCampaign(campaignId);
  const [selected, setSelected] = useState(tiers[1] ?? tiers[0]);
  const [confirmed, setConfirmed] = useState(false);

  return (
    <View style={{ backgroundColor: tc.card, borderRadius: 16, borderWidth: 1, borderColor: tc.border, padding: 14, gap: 14, maxWidth: 320 }}>
      <PartnerPass charity={c.charity.name} value="Partnering with" detail={`${money(selected, c.currency)}/mo`} />

      {confirmed ? (
        <View style={{ backgroundColor: GREEN + "1f", borderRadius: 12, padding: 12, gap: 6 }}>
          <Text style={{ color: tc.foreground, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>
            You're a monthly partner — {money(selected, c.currency)} a month to {c.charity.name}. Thank you for standing with them.
          </Text>
          <Text style={{ color: tc.muted, fontSize: 12 }}>You can change or pause it anytime in Settings.</Text>
        </View>
      ) : (
        <>
          <TierTiles tiers={tiers} selected={selected} onSelect={(n) => { setSelected(n); onTick(); }} tc={tc} />
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {BENEFITS.map((b, i) => (
              <Benefit key={b.label} icon={b.icon} label={b.label} color={b.color} delay={i * 70} reduce={false} tc={tc} />
            ))}
          </View>
          <HoldToGive
            label={`Hold to partner at ${money(selected, c.currency)}/mo`}
            holdLabel="Keep holding…"
            bg={GOLD}
            fg={colors.brand.deep}
            onConfirm={() => setConfirmed(true)}
          />
          <Text style={{ color: tc.muted, fontSize: 11, textAlign: "center" }}>Nothing starts until you hold to confirm.</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    aspectRatio: 1.62,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: "rgba(255,255,255,0.14)",
    overflow: "hidden",
    backgroundColor: "#0d1712",
  },
  face: { flex: 1, padding: 18, justifyContent: "space-between" },
  sheen: { position: "absolute", top: -40, bottom: -40, width: 46, backgroundColor: "rgba(255,255,255,0.14)" },
});
