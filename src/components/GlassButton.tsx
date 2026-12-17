/**
 * Liquid-glass button — the app's frosted glass material (see Glass.tsx, the
 * same treatment as the nav pill) shaped into a pressable pill, with optional
 * coloured tints and a soft press animation (scale + a glossy top sheen that
 * dips on press). Works on native (real backdrop blur) and web (backdrop-filter)
 * because it reuses <GlassFill />.
 *
 * Variants:
 *  - "glass"   neutral frosted glass (text follows the theme)
 *  - "primary" brand mint-tinted glass
 *  - "gold"    brand gold-tinted glass
 *  - "accent"  indigo-tinted glass
 * Pass an explicit `tint` (any colour) for a custom coloured glass.
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useColorScheme } from "nativewind";
import { GlassFill } from "./Glass";
import { colors } from "@/theme/colors";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type GlassButtonVariant = "glass" | "primary" | "gold" | "accent";

export type GlassButtonProps = {
  label?: string;
  children?: ReactNode;
  onPress?: () => void;
  variant?: GlassButtonVariant;
  /** Custom coloured-glass tint; overrides `variant`'s tint. */
  tint?: string;
  /** Override the label colour. */
  textColor?: string;
  /** Optional leading element (e.g. an icon). */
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
  const dark = colorScheme === "dark";
  const press = useSharedValue(0);

  const variantTint: Record<GlassButtonVariant, string | undefined> = {
    glass: undefined,
    primary: colors.brand.bright,
    gold: colors.gold.DEFAULT,
    accent: colors.accent,
  };
  const variantText: Record<GlassButtonVariant, string> = {
    glass: dark ? colors.white : colors.brand.deep,
    primary: colors.brand.deep,
    gold: colors.brand.deep,
    accent: colors.white,
  };

  const resolvedTint = tint ?? variantTint[variant];
  const resolvedText = textColor ?? (tint ? colors.white : variantText[variant]);
  const edge = dark ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.55)";
  // Glossy highlight strength at rest; dips to 0 on press for a "pushed" feel.
  const sheenRest = dark ? 0.1 : 0.22;

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withTiming(press.value ? 0.96 : 1, { duration: 120 }) }],
    opacity: withTiming(disabled ? 0.5 : 1, { duration: 120 }),
  }));
  const sheenStyle = useAnimatedStyle(() => ({
    opacity: withTiming(press.value ? 0 : sheenRest, { duration: 160 }),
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
      style={[
        styles.base,
        { borderColor: resolvedTint ? applyAlpha(resolvedTint, dark ? 0.45 : 0.6) : edge },
        containerStyle,
        style,
      ]}
    >
      {/* Frosted glass backdrop (blur on native, backdrop-filter on web). */}
      <GlassFill tintAlpha={resolvedTint ? (dark ? "4d" : "33") : undefined} />
      {/* Colour wash for the coloured-glass variants. */}
      {resolvedTint ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: applyAlpha(resolvedTint, dark ? 0.3 : 0.36) }]}
        />
      ) : null}
      {/* Glossy top sheen that animates on press. */}
      <Animated.View pointerEvents="none" style={[styles.sheen, sheenStyle]} />
      <View style={styles.content}>
        {icon}
        <Text style={[styles.label, { color: resolvedText }]} numberOfLines={1}>
          {busy ? "…" : label ?? children}
        </Text>
      </View>
    </AnimatedPressable>
  );
}

/** "#rrggbb" + 0..1 alpha → "#rrggbbaa". */
function applyAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex}${a}`;
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
  },
  sheen: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "55%",
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  label: {
    fontWeight: "700",
    fontSize: 16,
  },
});
