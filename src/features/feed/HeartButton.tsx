/**
 * Animated like button — a heart that pops, blooms its fill from the centre and
 * throws a ring of sparks while the count bumps. A native port of beui.dev's
 * "Like Button" micro-interaction (which is web/Framer-Motion): here the glyph
 * is a font icon, so the fill "bloom" is a scale/opacity cross-fade of the
 * filled heart over the outline, and the sparks + ring are Reanimated overlays.
 * Respects reduce-motion (fill still toggles; the burst/pop are skipped).
 */
import { useEffect, useRef } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { compact } from "@/lib/format";

const RED = colors.danger;
const EASE_OUT = Easing.out(Easing.cubic);
const SPARKS = 8;
// Even sparks fly far + big, odd ones near + small (mirrors beui's two rings).
const SPARK = Array.from({ length: SPARKS }, (_, i) => ({
  angle: -Math.PI / 2 + (i * 2 * Math.PI) / SPARKS,
  dist: i % 2 === 0 ? 16 : 12,
  size: i % 2 === 0 ? 4 : 3,
}));

function Spark({ progress, angle, dist, size }: { progress: SharedValue<number>; angle: number; dist: number; size: number }) {
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0, 0.15, 1], [0, 1, 0]),
      transform: [
        { translateX: Math.cos(angle) * dist * p },
        { translateY: Math.sin(angle) * dist * p },
        { scale: interpolate(p, [0, 0.2, 1], [0.4, 1, 0.6]) },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: RED }, style]}
    />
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
  const pop = useSharedValue(1);
  const fill = useSharedValue(liked ? 1 : 0);
  const ring = useSharedValue(0);
  const spark = useSharedValue(0);
  const countPop = useSharedValue(1);
  const prev = useRef(liked);

  useEffect(() => {
    if (liked === prev.current) return;
    prev.current = liked;
    if (liked) {
      fill.value = reduce ? 1 : withTiming(1, { duration: 320, easing: EASE_OUT });
      countPop.value = withSequence(withTiming(1.25, { duration: 110, easing: EASE_OUT }), withSpring(1, { damping: 7, stiffness: 260 }));
      if (!reduce) {
        pop.value = withSequence(
          withTiming(0.7, { duration: 90, easing: EASE_OUT }),
          withSpring(1, { damping: 6, stiffness: 240, mass: 0.6 }),
        );
        ring.value = 0;
        ring.value = withTiming(1, { duration: 400, easing: EASE_OUT });
        spark.value = 0;
        spark.value = withTiming(1, { duration: 440, easing: EASE_OUT });
      }
    } else {
      fill.value = reduce ? 0 : withTiming(0, { duration: 180, easing: EASE_OUT });
    }
  }, [liked, reduce]);

  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: 0.6 + fill.value * 0.4 }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.value > 0 && ring.value < 1 ? 1 - ring.value : 0,
    transform: [{ scale: 0.3 + ring.value * 1.6 }],
  }));
  const countStyle = useAnimatedStyle(() => ({ transform: [{ scale: countPop.value }] }));

  return (
    <Pressable className={vertical ? "items-center gap-1" : "flex-row items-center gap-1.5"} hitSlop={6} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: liked }}>
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        {!reduce ? (
          <>
            <Animated.View
              pointerEvents="none"
              style={[{ position: "absolute", width: size * 0.9, height: size * 0.9, borderRadius: size, borderWidth: 2, borderColor: RED }, ringStyle]}
            />
            {SPARK.map((s, i) => (
              <Spark key={i} progress={spark} angle={s.angle} dist={s.dist} size={s.size} />
            ))}
          </>
        ) : null}
        <Animated.View style={popStyle}>
          <AppIcon name="heart" size={size} color={liked ? RED : color ?? tc.foreground} />
          <Animated.View style={[{ position: "absolute", top: 0, left: 0 }, fillStyle]}>
            <AppIcon name="heart" size={size} color={RED} filled />
          </Animated.View>
        </Animated.View>
      </View>
      {count != null ? (
        <Animated.Text style={[{ fontSize: vertical ? 12 : 14, color: color ?? tc.foreground, fontWeight: vertical ? "600" : "400" }, countStyle]}>{compact(count)}</Animated.Text>
      ) : null}
    </Pressable>
  );
}
