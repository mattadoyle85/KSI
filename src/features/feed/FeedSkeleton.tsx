/**
 * Loading skeleton for the home feed — a shimmering story rail plus a couple of
 * placeholder post cards, shown while the feed loads (instead of a bare
 * spinner), Instagram-style. Honours the theme and reduce-motion.
 */
import { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useThemeColors } from "@/theme/useTheme";

const FEED_MAX = 470;

/** A grey placeholder block that gently pulses. Share one shimmer across all. */
function Block({ w, h, r = 8, mt = 0, color, style }: { w: number | string; h: number; r?: number; mt?: number; color: string; style: any }) {
  return <Animated.View style={[{ width: w as number, height: h, borderRadius: r, marginTop: mt, backgroundColor: color }, style]} />;
}

function SkeletonCard({ color, shimmer }: { color: string; shimmer: any }) {
  return (
    <View style={{ width: "100%", maxWidth: FEED_MAX, alignSelf: "center", paddingTop: 14 }}>
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 12 }}>
        <Block w={40} h={40} r={20} color={color} style={shimmer} />
        <View>
          <Block w={130} h={12} color={color} style={shimmer} />
          <Block w={80} h={10} mt={6} color={color} style={shimmer} />
        </View>
      </View>
      {/* Media */}
      <View style={{ paddingHorizontal: 12 }}>
        <Block w="100%" h={360} r={16} color={color} style={shimmer} />
      </View>
      {/* Action row + caption */}
      <View style={{ flexDirection: "row", gap: 18, paddingHorizontal: 16, paddingTop: 14 }}>
        <Block w={26} h={26} r={13} color={color} style={shimmer} />
        <Block w={26} h={26} r={13} color={color} style={shimmer} />
        <Block w={26} h={26} r={13} color={color} style={shimmer} />
      </View>
      <View style={{ paddingHorizontal: 16 }}>
        <Block w="70%" h={12} mt={14} color={color} style={shimmer} />
        <Block w="45%" h={12} mt={8} color={color} style={shimmer} />
      </View>
    </View>
  );
}

/** Shared pulsing shimmer + the theme's placeholder colour. */
function useShimmer() {
  const tc = useThemeColors();
  const reduce = useReducedMotion();
  const v = useSharedValue(reduce ? 0.7 : 0.5);
  useEffect(() => {
    if (reduce) return;
    v.value = withRepeat(withTiming(1, { duration: 750, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [reduce]);
  const shimmer = useAnimatedStyle(() => ({ opacity: v.value }));
  return { color: tc.foreground + "14", shimmer };
}

/** A single placeholder post card (e.g. the single-post screen while it loads). */
export function PostCardSkeleton() {
  const { color, shimmer } = useShimmer();
  return <SkeletonCard color={color} shimmer={shimmer} />;
}

export function FeedSkeleton() {
  const tc = useThemeColors();
  const { color, shimmer } = useShimmer();

  return (
    <View style={{ flex: 1 }}>
      {/* Story rail */}
      <View style={{ flexDirection: "row", gap: 16, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tc.border }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ alignItems: "center", gap: 7 }}>
            <Block w={60} h={60} r={30} color={color} style={shimmer} />
            <Block w={44} h={9} color={color} style={shimmer} />
          </View>
        ))}
      </View>
      {/* Post cards */}
      <SkeletonCard color={color} shimmer={shimmer} />
      <SkeletonCard color={color} shimmer={shimmer} />
    </View>
  );
}
