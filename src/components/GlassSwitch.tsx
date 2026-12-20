/**
 * A polished on/off switch in the app's elio / liquid-glass style — a frosted
 * glass track (GlassFill) that fills with the brand orange when on, and a white
 * thumb that springs across. Used for the Settings notification toggles in place
 * of the platform <Switch>, so they read as part of KSI's glass system in both
 * light and dark.
 */
import { useEffect } from "react";
import { Pressable, View, StyleSheet, Platform } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { GlassFill } from "@/components/Glass";
import { colors } from "@/theme/colors";

const W = 52;
const H = 30;
const PAD = 3;
const THUMB = H - PAD * 2; // 24

export function GlassSwitch({
  value,
  onValueChange,
  label,
  disabled,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  const p = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    p.value = withSpring(value ? 1 : 0, { damping: 16, stiffness: 220, mass: 0.6 });
  }, [value]);

  const onStyle = useAnimatedStyle(() => ({ opacity: withTiming(value ? 1 : 0, { duration: 160 }) }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: PAD + p.value * (W - THUMB - PAD * 2) }],
  }));

  return (
    <Pressable
      onPress={() => !disabled && onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      accessibilityLabel={label}
      style={{ width: W, height: H, borderRadius: H / 2, overflow: "hidden", opacity: disabled ? 0.5 : 1 }}
    >
      {/* Off: frosted glass track. */}
      <GlassFill tintAlpha="59" />
      {/* On: brand-orange fill that crossfades in. */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.brand.bright }, onStyle]}
      />
      {/* Thumb. */}
      <Animated.View
        style={[
          {
            position: "absolute",
            top: PAD,
            width: THUMB,
            height: THUMB,
            borderRadius: THUMB / 2,
            backgroundColor: colors.white,
            ...Platform.select({
              web: { boxShadow: "0 1px 3px rgba(0,0,0,0.3)" },
              default: { shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
            }),
          },
          thumbStyle,
        ]}
      />
    </Pressable>
  );
}
