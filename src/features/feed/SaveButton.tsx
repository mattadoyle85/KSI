/**
 * Animated save / bookmark button — a native port of beui.dev's "Bookmark
 * Button" micro-interaction. Saving drops the filled ribbon into the bookmark
 * from above with a little spring, and a check cuts into it; unsaving lifts the
 * ribbon back out the top. The glyph is a font icon, so the ribbon "drop" is the
 * filled bookmark sliding down (clipped) over the outline, and the check is a
 * Reanimated SVG path that draws in. Respects reduce-motion.
 */
import { useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

const GOLD = colors.gold.DEFAULT;
const CUT = colors.canvas.light; // check "cuts into" the gold fill
const EASE_OUT = Easing.out(Easing.cubic);
const EASE_IN = Easing.in(Easing.cubic);
const DASH = 10; // ~length of the check path, for the draw-in

const AnimatedPath = Animated.createAnimatedComponent(Path);

export function SaveButton({
  saved,
  onPress,
  size = 26,
  color,
  label = false,
}: {
  saved: boolean;
  onPress?: () => void;
  size?: number;
  /** Override the inactive icon + label color (e.g. white over video). Defaults to the theme foreground. */
  color?: string;
  /** Show a "Save" / "Saved" label under the icon (rail/over-video style). */
  label?: boolean;
}) {
  const tc = useThemeColors();
  const reduce = useReducedMotion();
  const rest = -size * 0.55; // ribbon parked above the slot
  const tap = useSharedValue(1);
  const drop = useSharedValue(saved ? 0 : rest);
  const fill = useSharedValue(saved ? 1 : 0);
  const check = useSharedValue(saved ? 1 : 0);
  const prev = useRef(saved);

  useEffect(() => {
    if (saved === prev.current) return;
    prev.current = saved;
    if (saved) {
      fill.value = reduce ? 1 : withTiming(1, { duration: 120, easing: EASE_OUT });
      if (reduce) {
        drop.value = 0;
        check.value = 1;
      } else {
        drop.value = rest;
        drop.value = withSpring(0, { stiffness: 520, damping: 26, mass: 0.7 });
        check.value = 0;
        check.value = withDelay(160, withTiming(1, { duration: 220, easing: EASE_OUT }));
      }
    } else {
      check.value = withTiming(0, { duration: 100, easing: EASE_OUT });
      fill.value = withTiming(0, { duration: 200, easing: EASE_OUT });
      drop.value = reduce ? rest : withTiming(rest, { duration: 200, easing: EASE_IN });
    }
  }, [saved, reduce]);

  const tapStyle = useAnimatedStyle(() => ({ transform: [{ scale: tap.value }] }));
  const ribbonStyle = useAnimatedStyle(() => ({ opacity: fill.value, transform: [{ translateY: drop.value }] }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: DASH * (1 - check.value) }));

  const checkSize = size * 0.74;

  return (
    <Pressable
      hitSlop={6}
      onPress={onPress}
      onPressIn={() => {
        tap.value = withTiming(0.94, { duration: 80, easing: EASE_OUT });
      }}
      onPressOut={() => {
        tap.value = withSpring(1, { damping: 10, stiffness: 300 });
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
    >
      <Animated.View style={[{ width: size, height: size, alignItems: "center", justifyContent: "center", overflow: "hidden" }, tapStyle]}>
        {/* the slot (outline) */}
        <AppIcon name="bookmark" size={size} color={saved ? GOLD : color ?? tc.foreground} />
        {/* the ribbon that drops in */}
        <Animated.View style={[{ position: "absolute", top: 0, left: 0, right: 0, alignItems: "center" }, ribbonStyle]}>
          <AppIcon name="bookmark" size={size} color={GOLD} filled />
        </Animated.View>
        {/* the check that cuts in */}
        <Svg
          pointerEvents="none"
          width={checkSize}
          height={checkSize}
          viewBox="0 0 24 24"
          style={{ position: "absolute", top: (size - checkSize) / 2 - size * 0.04, left: (size - checkSize) / 2 }}
        >
          <AnimatedPath
            d="M9 9.75l2.1 2.1L15 8"
            stroke={CUT}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={DASH}
            animatedProps={checkProps}
          />
        </Svg>
      </Animated.View>
      {label ? (
        <Text style={{ color: color ?? tc.foreground, fontSize: 11, fontWeight: "500", marginTop: 2 }}>
          {saved ? "Saved" : "Save"}
        </Text>
      ) : null}
    </Pressable>
  );
}
