/**
 * Flat auth button — a clean, solid pill. Variants:
 *   - "primary": solid orange fill, dark label (the main call to action)
 *   - "blue":    solid baby-blue fill, dark label
 *   - "gold":    solid gold fill, dark label
 *   - "glass":   light frosted-glass fill (translucent white + blur on web),
 *                light border, white label — social / tertiary actions that
 *                need to read on a dark or busy background
 *   - "outline": transparent fill, thin light border, white label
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
  const fill =
    variant === "primary"
      ? colors.warm.orange
      : variant === "blue"
        ? colors.warm.blue
        : variant === "gold"
          ? colors.gold.DEFAULT
          : variant === "glass"
            ? "rgba(255,255,255,0.12)"
            : "transparent";
  // Light label on glass/outline; dark ink on the bright fills.
  const textColor = variant === "outline" || variant === "glass" ? colors.warm.cream : colors.warm.ink;
  const borderColor =
    variant === "glass" ? "rgba(255,255,255,0.24)" : variant === "outline" ? colors.warm.line : "transparent";
  // Real frosted blur only where the platform supports it (web).
  const glassWeb =
    variant === "glass" && Platform.OS === "web"
      ? ({ backdropFilter: "blur(14px) saturate(160%)", WebkitBackdropFilter: "blur(14px) saturate(160%)" } as ViewStyle)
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
        glassWeb,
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
