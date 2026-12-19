/**
 * Renders the live-room reaction hearts: each heart rises, drifts side to side,
 * pops in and fades out over ~2.4s, then removes itself. Non-interactive — it
 * sits above the video and lets taps fall through to the controls beneath it.
 */
import { useEffect, useMemo } from "react";
import { Animated, Easing, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import type { Heart } from "./useReactions";

const RISE = 240;
const DURATION = 2400;

function FloatingHeart({ heart, onDone }: { heart: Heart; onDone: (key: number) => void }) {
  const t = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    Animated.timing(t, {
      toValue: 1,
      duration: DURATION,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => onDone(heart.key));
    // Animate once on mount; heart.key is stable for this instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, -RISE] });
  const translateX = t.interpolate({
    inputRange: [0, 0.35, 0.7, 1],
    outputRange: [0, heart.x, -heart.x, heart.x * 0.5],
  });
  const opacity = t.interpolate({ inputRange: [0, 0.12, 0.75, 1], outputRange: [0, 1, 1, 0] });
  const scale = t.interpolate({ inputRange: [0, 0.18, 1], outputRange: [0.6, 1.15, 0.9] });

  return (
    <Animated.View
      style={{ position: "absolute", bottom: 0, opacity, transform: [{ translateY }, { translateX }, { scale }] }}
    >
      <AppIcon name="heart" size={32} color={`hsl(${heart.hue} 85% 62%)`} filled />
    </Animated.View>
  );
}

export function FloatingHearts({
  hearts,
  onDone,
  bottom = 0,
}: {
  hearts: Heart[];
  onDone: (key: number) => void;
  bottom?: number;
}) {
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", right: 20, bottom, width: 56, height: 320, alignItems: "center", justifyContent: "flex-end" }}
    >
      {hearts.map((h) => (
        <FloatingHeart key={h.key} heart={h} onDone={onDone} />
      ))}
    </View>
  );
}
