/**
 * Auth button — glass pills. Variants:
 *   - "primary": tinted-glass orange (translucent + blur sheen on web), dark
 *                label — the main call to action
 *   - "blue":    tinted-glass baby-blue, dark label
 *   - "gold":    solid gold fill, dark label
 *   - "glass":   heavy frosted glass with a faint warm tint, light label —
 *                social / tertiary actions on a dark or busy background
 *   - "outline": transparent, thin light border, light label
 *
 * The blur + inset sheen are real on web (backdrop-filter / box-shadow); native
 * falls back to the translucent fill + light rim, which still reads as glass.
 */
import type { ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/theme/colors";

export type AuthButtonVariant = "primary" | "blue" | "gold" | "glass" | "outline";

export type AuthButtonProps = {
  label?: string;
  onPress?: () => void;
  variant?: AuthButtonVariant;
  icon?: ReactNode;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** #RRGGBB → rgba() string at the given alpha. */
function rgba(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function AuthButton({
  label,
  onPress,
  variant = "outline",
  icon,
  busy,
  disabled,
  style,
  accessibilityLabel,
}: AuthButtonProps) {
  const isTinted = variant === "primary" || variant === "blue";
  const isGlassy = isTinted || variant === "glass";

  const fill =
    variant === "primary"
      ? rgba(colors.warm.orange, 0.62) // translucent orange glass — backdrop shows through
      : variant === "blue"
        ? rgba(colors.warm.blue, 0.68) // translucent baby-blue glass
        : variant === "gold"
          ? colors.gold.DEFAULT
          : variant === "glass"
            ? "rgba(255,255,255,0.14)" // light frost
            : "transparent";

  // Light label on the translucent orange / frosted / outline; dark ink on the
  // light baby-blue and gold fills.
  const textColor =
    variant === "blue" || variant === "gold" ? colors.warm.ink : colors.warm.cream;

  const borderColor = isTinted
    ? "rgba(255,255,255,0.12)" // soft glass rim on the colour
    : variant === "glass"
      ? "rgba(255,255,255,0.14)"
      : variant === "outline"
        ? colors.warm.line
        : "transparent";

  // Real frosted blur + sheen, web only.
  const webGlass =
    isGlassy && Platform.OS === "web"
      ? ({
          backdropFilter: variant === "glass" ? "blur(22px) saturate(140%)" : "blur(10px) saturate(150%)",
          WebkitBackdropFilter: variant === "glass" ? "blur(22px) saturate(140%)" : "blur(10px) saturate(150%)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 6px 18px rgba(0,0,0,0.20)",
        } as unknown as ViewStyle)
      : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: fill, borderColor, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        webGlass,
        style,
      ]}
    >
      <View style={styles.content}>
        {icon}
        <Text style={[styles.label, { color: textColor }]} numberOfLines={1}>
          {busy ? "…" : label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: "center",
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
  },
});
