/**
 * The home-bar entry to the Kingdom Seed Assistant: a sparkles icon that
 * gently breathes and sends out a soft halo every couple of seconds to draw
 * the eye, without nagging. Reduce-motion renders a plain, still icon.
 */
import { useEffect } from "react";
import { Pressable } from "react-native";
import { router } from "expo-router";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";

const EASE = Easing.out(Easing.cubic);

export function AssistantButton({ color, size = 23 }: { color: string; size?: number }) {
  const reduce = useReducedMotion();
  const breathe = useSharedValue(1);
  const halo = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    // A slow in/out breath, then a beat of rest before the next one.
    breathe.value = withRepeat(
      withSequence(
        withTiming(1.14, { duration: 850, easing: EASE }),
        withTiming(1, { duration: 850, easing: EASE }),
        withDelay(900, withTiming(1, { duration: 0 })),
      ),
      -1,
    );
    // A halo that blooms outward and fades, timed with the breath.
    halo.value = withRepeat(
      withSequence(withTiming(1, { duration: 1700, easing: EASE }), withDelay(900, withTiming(0, { duration: 0 }))),
      -1,
    );
  }, [reduce]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }] }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(halo.value, [0, 0.15, 1], [0, 0.45, 0]),
    transform: [{ scale: 0.7 + halo.value * 1.6 }],
  }));

  return (
    <Pressable hitSlop={8} onPress={() => router.push("/assistant")} accessibilityRole="button" accessibilityLabel="Open the Kingdom Seed assistant">
      <Animated.View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        {!reduce ? (
          <Animated.View
            pointerEvents="none"
            style={[
              { position: "absolute", width: size, height: size, borderRadius: size, backgroundColor: colors.brand.bright },
              haloStyle,
            ]}
          />
        ) : null}
        <Animated.View style={iconStyle}>
          <AppIcon name="sparkles" size={size} color={color} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
