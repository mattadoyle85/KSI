/**
 * Animated like button — "Like Burst".
 *
 * A native (Reanimated) port of designbookmark.com/motion "Like burst": on like
 * the heart squashes down and springs back up with a stretch, its fill blooms
 * red, a ring of coloured dots flies out and fades, and the count rolls up by
 * one. Unlike dips the heart, empties the fill and rolls the count back.
 *
 * The springs are kept verbatim from the reference's shared tokens so the motion
 * matches: heart pop = stiffness 520 / damping 13 (--spring-pop), fill bloom =
 * 300 / 26, count roll = 260 / 20 (--count-roll) — mass 1, which is the engine's
 * `a = -k·x − c·v` with no scaling, i.e. identical physics. The dot ring eases
 * out over 0.55s exactly as the source does.
 *
 * Adapted to this app: the glyph is our font heart (fill is a cross-fade of the
 * filled heart over the outline), the layout is our inline icon+count (not the
 * demo's pill chip), and the dot palette is pulled from our theme tokens so it
 * stays on-brand whatever the current colours are. Respects reduce-motion
 * (fill still toggles; squash / burst / roll are skipped).
 */
import { useEffect, useRef, useState } from "react";
import { Pressable, View, type TextStyle } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { compact } from "@/lib/format";

const RED = colors.danger;
// Dot ring palette, drawn from our own tokens so it tracks the theme (gold/green
// now, the Instagram ring after the recolor lands) instead of hardcoded hex.
// Heart-red bookends mirror the reference's rainbow ring.
const BURST = [
  RED,
  colors.gold.DEFAULT,
  colors.brand.bright,
  colors.verified,
  colors.accent,
  colors.gold.soft,
  colors.brand.bright,
  RED,
];
const DOTS = BURST.length; // 8

// Spring configs (stiffness / damping) kept from the reference tokens.
const POP = { stiffness: 520, damping: 13, mass: 1 } as const;
const FILL = { stiffness: 300, damping: 26, mass: 1 } as const;
const ROLL = { stiffness: 260, damping: 20, mass: 1 } as const;

/** One coloured dot flying out of the heart centre and fading, per the source. */
function Dot({ progress, i, unit }: { progress: SharedValue<number>; i: number; unit: number }) {
  const angle = (i / DOTS) * Math.PI * 2 + 0.2;
  const d = 6 * unit;
  const style = useAnimatedStyle(() => {
    const k = progress.value;
    const e = 1 - Math.pow(1 - k, 3); // easeOutCubic — distance eases, opacity/scale stay linear
    const r = (10 + e * (22 + (i % 2) * 6)) * unit;
    return {
      opacity: k <= 0 || k >= 1 ? 0 : 1 - k * k,
      transform: [
        { translateX: Math.cos(angle) * r },
        { translateY: Math.sin(angle) * r },
        { scale: 1 - 0.7 * k },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", left: -d / 2, top: -d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: BURST[i] }, style]}
    />
  );
}

/** Whole-number vertical roll (odometer-style) — rolls up on increase, down on decrease. */
function RollingCount({ value, fontSize, color, weight, reduce }: { value: number; fontSize: number; color: string; weight: "400" | "600"; reduce: boolean }) {
  const lh = fontSize + 3;
  const text = compact(value);
  const [display, setDisplay] = useState(text);
  const [incoming, setIncoming] = useState<string | null>(null);
  const prevValue = useRef(value);
  const dir = useRef(1); // +1 up (like), -1 down (unlike)
  const y = useSharedValue(0);

  const finish = (t: string) => {
    setDisplay(t);
    setIncoming(null);
    y.value = 0;
  };

  useEffect(() => {
    const up = value >= prevValue.current;
    prevValue.current = value;
    if (text === display) return;
    if (reduce) {
      setDisplay(text);
      return;
    }
    dir.current = up ? 1 : -1;
    setIncoming(text);
    y.value = 0;
    y.value = withSpring(-dir.current * lh, ROLL, (done) => {
      if (done) runOnJS(finish)(text);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const colStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const textStyle: TextStyle = { fontSize, lineHeight: lh, color, fontWeight: weight, fontVariant: ["tabular-nums"] };

  return (
    <View style={{ height: lh, overflow: "hidden" }}>
      <Animated.View style={colStyle}>
        <Animated.Text style={textStyle}>{display}</Animated.Text>
        {incoming != null ? (
          <Animated.Text style={[textStyle, { position: "absolute", left: 0, top: dir.current > 0 ? lh : -lh }]}>{incoming}</Animated.Text>
        ) : null}
      </Animated.View>
    </View>
  );
}

export function HeartButton({
  liked,
  count,
  onPress,
  size = 26,
  vertical = false,
  color,
}: {
  liked: boolean;
  count?: number;
  onPress?: () => void;
  size?: number;
  /** Stack the count under the icon (rail/over-video style) instead of beside it. */
  vertical?: boolean;
  /** Override the inactive icon + count color (e.g. white over video). Defaults to the theme foreground. */
  color?: string;
}) {
  const tc = useThemeColors();
  const reduce = useReducedMotion();
  const unit = size / 26;
  const h = useSharedValue(1); // heart squash/stretch (1 = rest)
  const fill = useSharedValue(liked ? 1 : 0);
  const burst = useSharedValue(0);
  const prev = useRef(liked);

  useEffect(() => {
    if (liked === prev.current) return;
    prev.current = liked;
    if (reduce) {
      fill.value = liked ? 1 : 0;
      return;
    }
    if (liked) {
      h.value = 0.6; // squash, then spring up past 1 (stretch) with a velocity kick
      h.value = withSpring(1, { ...POP, velocity: 9 });
      fill.value = withSpring(1, FILL);
      burst.value = 0;
      burst.value = withTiming(1, { duration: 550, easing: Easing.linear });
    } else {
      h.value = 0.85; // small dip
      h.value = withSpring(1, { ...POP, velocity: 3 });
      fill.value = withSpring(0, FILL);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liked, reduce]);

  // Squash-and-stretch: wider as it squashes (sq < 1), narrower as it stretches (sq > 1).
  const heartStyle = useAnimatedStyle(() => {
    const sq = h.value;
    const sx = sq * (2 - Math.min(sq, 1.15));
    return { transform: [{ scaleX: sx }, { scaleY: sq }] };
  });
  const fillStyle = useAnimatedStyle(() => ({ opacity: fill.value }));

  return (
    <Pressable
      className={vertical ? "items-center gap-1" : "flex-row items-center gap-1.5"}
      hitSlop={6}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: liked }}
    >
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        {!reduce ? (
          <View pointerEvents="none" style={{ width: 0, height: 0 }}>
            {BURST.map((_, i) => (
              <Dot key={i} progress={burst} i={i} unit={unit} />
            ))}
          </View>
        ) : null}
        <Animated.View style={heartStyle}>
          <AppIcon name="heart" size={size} color={color ?? tc.foreground} />
          <Animated.View style={[{ position: "absolute", top: 0, left: 0 }, fillStyle]}>
            <AppIcon name="heart" size={size} color={RED} filled />
          </Animated.View>
        </Animated.View>
      </View>
      {count != null ? (
        <RollingCount value={count} fontSize={vertical ? 12 : 14} color={color ?? tc.foreground} weight={vertical ? "600" : "400"} reduce={reduce} />
      ) : null}
    </Pressable>
  );
}
