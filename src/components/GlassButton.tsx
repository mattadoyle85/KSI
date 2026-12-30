/**
 * Liquid-glass button — a translucent, glossy pill that lets the colourful
 * backdrop show through (pair it with <AuthBackdrop /> or any rich background;
 * on a flat colour it can't read as glass).
 *
 * This is a CSS/native *approximation* of the Liquid Glass UI look — that kit is
 * a WebGL2 shader and can't run in React Native. Here the effect is: a real
 * backdrop blur (expo-blur on native; backdrop-filter on web via the shared
 * #ksi-glass-pane rule from Glass.tsx), a thin translucent fill, a bright rim,
 * an SVG specular gloss across the top, and a hover-swell / press animation.
 *
 * Variants: "glass" (clear, sees the backdrop through it) and coloured tints
 * "primary" (mint) / "gold" / "accent" (indigo). Pass `tint` for a custom colour.
 */
import type { ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useColorScheme } from "nativewind";
import { ensureGlassDefs } from "./Glass";
import { colors } from "@/theme/colors";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type GlassButtonVariant = "glass" | "primary" | "gold" | "accent";

export type GlassButtonProps = {
  label?: string;
  children?: ReactNode;
  onPress?: () => void;
  variant?: GlassButtonVariant;
  tint?: string;
  textColor?: string;
  icon?: ReactNode;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function GlassButton({
  label,
  children,
  onPress,
  variant = "glass",
  tint,
  textColor,
  icon,
  disabled,
  busy,
  style,
  accessibilityLabel,
}: GlassButtonProps) {
  const { colorScheme } = useColorScheme();
  const dark = colorScheme !== "light"; // auth backdrop is dark either way
  ensureGlassDefs();

  const hover = useSharedValue(0);
  const press = useSharedValue(0);

  const variantTint: Record<GlassButtonVariant, string | undefined> = {
    glass: undefined,
    primary: colors.brand.bright, // mint
    gold: colors.gold.DEFAULT,
    accent: "#6366f1", // indigo
  };
  const resolvedTint = tint ?? variantTint[variant];

  // Translucent fill: clear glass is a whisper of white; coloured glass is its
  // tint at low alpha so the backdrop still glows through.
  // The bright rim reads as a bevel on web (where backdrop-filter refracts
  // behind it); on native the same 1px rim shows as a hard white hairline along
  // the top edge, so we soften it there while leaving web untouched.
  const onWeb = Platform.OS === "web";
  const rim = resolvedTint
    ? rgba(resolvedTint, onWeb ? 0.95 : 0.55)
    : onWeb
      ? "rgba(255,255,255,0.45)"
      : "rgba(255,255,255,0.12)";
  const resolvedText = textColor ?? "#ffffff";
  // Top specular stop: near-opaque white gives the glass sheen on web; on native
  // that bright cap arcs into a white line at the top, so dial it back.
  const glossTop = onWeb ? 0.9 : 0.32;

  const containerStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withTiming(press.value ? 0.97 : hover.value ? 1.03 : 1, { duration: 140 }) },
    ],
    opacity: withTiming(disabled ? 0.5 : 1, { duration: 140 }),
  }));
  // Gloss lifts a touch on hover, dips on press — the "swell / push" feel.
  const glossStyle = useAnimatedStyle(() => ({
    opacity: withTiming(press.value ? 0.12 : hover.value ? 0.5 : 0.36, { duration: 180 }),
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled || busy}
      onPress={onPress}
      onPressIn={() => {
        press.value = 1;
      }}
      onPressOut={() => {
        press.value = 0;
      }}
      onHoverIn={() => {
        hover.value = 1;
      }}
      onHoverOut={() => {
        hover.value = 0;
      }}
      style={[styles.base, { borderColor: rim }, containerStyle, style]}
    >
      {/* Real backdrop blur: native via BlurView; web via #ksi-glass-pane rule. */}
      <BlurView
        tint={dark ? "dark" : "light"}
        intensity={Platform.OS === "web" ? 20 : 26}
        nativeID="ksi-glass-pane"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: resolvedTint ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.12)" },
        ]}
      />
      {/* Clean colour wash on top of the blur so the tint reads true. */}
      {resolvedTint ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: rgba(resolvedTint, 0.5) }]} />
      ) : null}
      {/* Specular gloss sweeping across the top third. */}
      <Animated.View style={[StyleSheet.absoluteFill, glossStyle]} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="glass-gloss" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#ffffff" stopOpacity={glossTop} />
              <Stop offset="45%" stopColor="#ffffff" stopOpacity={0.12} />
              <Stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#glass-gloss)" />
        </Svg>
      </Animated.View>
      <View style={styles.content}>
        {icon}
        <Text style={[styles.label, { color: resolvedText }]} numberOfLines={1}>
          {busy ? "…" : label ?? children}
        </Text>
      </View>
    </AnimatedPressable>
  );
}

/** "#rrggbb" + 0..1 alpha → "rgba(r,g,b,a)". */
function rgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, "$1$1") : h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const styles = StyleSheet.create({
  base: {
    height: 54,
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    justifyContent: "center",
    // Soft drop shadow so the pill floats off the backdrop.
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 20,
  },
  label: {
    fontWeight: "700",
    fontSize: 16,
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
