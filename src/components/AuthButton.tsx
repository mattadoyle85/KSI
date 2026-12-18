/**
 * Flat auth button — a clean, solid (or outlined) pill with no blur, gloss or
 * glow. Replaces the old liquid-glass look on the auth screens. Three variants:
 *   - "primary": solid mint fill, dark label (the main call to action)
 *   - "gold":    solid gold fill, dark label
 *   - "outline": transparent fill, thin light border, white label (social /
 *                secondary actions)
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/theme/colors";

export type AuthButtonVariant = "primary" | "blue" | "gold" | "outline";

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
          : "transparent";
  // Dark ink on the bright fills; limestone label on the outline.
  const textColor = variant === "outline" ? colors.warm.cream : colors.warm.ink;
  const borderColor = variant === "outline" ? colors.warm.line : "transparent";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: fill, borderColor, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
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
