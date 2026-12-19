/**
 * Instagram-style pre-live countdown. Shows a big 3 → 2 → 1 over a dimmed
 * backdrop, each number popping in (scale + fade), then calls `onDone` exactly
 * once. Rendered as a full-screen overlay above the camera preview while the
 * composer is in its "countdown" phase.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Text, View } from "react-native";

export function Countdown({ from = 3, onDone }: { from?: number; onDone: () => void }) {
  const [n, setN] = useState(from);
  const scale = useMemo(() => new Animated.Value(0.4), []);
  const opacity = useMemo(() => new Animated.Value(0), []);
  const fired = useRef(false);

  // One timer per number: tick down every second; when we pass 0, fire onDone
  // once (from the effect body, never from inside a state updater).
  useEffect(() => {
    if (n <= 0) {
      if (!fired.current) {
        fired.current = true;
        onDone();
      }
      return;
    }
    const id = setTimeout(() => setN((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [n, onDone]);

  // Pop each number in as it appears.
  useEffect(() => {
    if (n <= 0) return;
    scale.setValue(0.4);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [n, scale, opacity]);

  if (n <= 0) return null;

  return (
    <View className="absolute inset-0 items-center justify-center bg-black/50" pointerEvents="none">
      <Animated.View style={{ transform: [{ scale }], opacity }}>
        <View className="w-28 h-28 rounded-full items-center justify-center bg-black/40 border-2 border-white/70">
          <Text className="text-white font-bold" style={{ fontSize: 64, lineHeight: 74 }}>
            {n}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}
