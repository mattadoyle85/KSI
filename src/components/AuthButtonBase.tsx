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
 *
 * This is the shared base. On web, the real WebGL liquid-glass treatment for the
 * "primary" CTA is layered on in AuthButton.web.tsx; native uses this directly.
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

export function AuthButtonBase({
  label,
  onPress,
  variant = "outline",
  icon,
  busy,
  disabled,
  style,
  accessibilityLabel,
}: AuthButtonProps) {
  // "primary" is a solid dark-maroon CTA (crisp on the aurora ground); only
  // "blue" still uses the vivid tinted-glass treatment.
  const isTinted = variant === "blue";
  const isGlassy = isTinted || variant === "glass";

  // Vivid tinted glass (like the "Flow" reference): the colour reads richly, a
  // top sheen + colour glow give depth. On web the fill is a touch more
  // translucent so the aurora refracts through the liquid-glass displacement
  // filter; native stays more opaque (no backdrop refraction there).
  const onWeb = Platform.OS === "web";
  const fill =
    variant === "primary"
      ? "#3A0A18" // solid dark maroon/oxblood — the main CTA
      : variant === "blue"
        ? rgba(colors.warm.blue, onWeb ? 0.52 : 0.78)
        : variant === "gold"
          ? colors.gold.DEFAULT
          : variant === "glass"
            ? "rgba(255,255,255,0.1)" // light frost
            : "transparent";

  // Dark ink reads on the light baby-blue + gold; light label on orange/frost/outline.
  const textColor =
    variant === "blue" || variant === "gold" ? colors.warm.ink : colors.warm.cream;

  const borderColor = isTinted
    ? "rgba(255,255,255,0.22)" // bright top-rim glass edge
    : variant === "primary"
      ? "rgba(255,255,255,0.16)" // faint rim so the dark CTA lifts off the ground
      : variant === "glass"
        ? "rgba(255,255,255,0.14)"
        : variant === "outline"
          ? colors.warm.line
          : "transparent";

  // Soft drop shadow lifts the solid primary CTA off the aurora ground.
  const primaryShadow: ViewStyle | null =
    variant === "primary"
      ? Platform.OS === "web"
        ? ({ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 8px 22px rgba(0,0,0,0.38)" } as unknown as ViewStyle)
        : { shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 }
      : null;

  // Coloured outer glow for the tinted buttons (the Flow-style halo).
  const glow =
    variant === "primary"
      ? rgba(colors.warm.orange, 0.4)
      : variant === "blue"
        ? rgba(colors.warm.blue, 0.33)
        : null;

  // Real frosted blur + sheen, web only.
  const webGlass =
    isGlassy && Platform.OS === "web"
      ? variant === "glass"
        ? ({
            backdropFilter: "blur(22px) saturate(140%)",
            WebkitBackdropFilter: "blur(22px) saturate(140%)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 6px 18px rgba(0,0,0,0.20)",
          } as unknown as ViewStyle)
        : ({
            // top-to-bottom glass sheen layered over the tint
            backgroundImage:
              "linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.05) 42%, rgba(255,255,255,0) 100%)",
            // liquid-glass refraction: the aurora is displaced through #ksi-glass
            backdropFilter: "url(#ksi-glass) blur(6px) saturate(175%)",
            WebkitBackdropFilter: "url(#ksi-glass) blur(6px) saturate(175%)",
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -10px 20px rgba(0,0,0,0.14), inset 22px -14px 40px rgba(255,255,255,0.1), 0 8px 22px ${glow}`,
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
        primaryShadow,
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
