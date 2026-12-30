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

  // Vivid tinted glass (like the "Flow" reference): the colour reads richly, a
  // top sheen + colour glow give depth. On web the fill is a touch more
  // translucent so the aurora refracts through the liquid-glass displacement
  // filter; native stays more opaque (no backdrop refraction there).
  const onWeb = Platform.OS === "web";
  const fill =
    variant === "primary"
      ? rgba(colors.warm.orange, onWeb ? 0.55 : 0.82)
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

  // The light glass rim is a web affordance: box-shadow/backdrop-filter give the
  // pill depth so a faint white edge reads as a bevel. On native there's no
  // blur/refraction behind it, so the 1px rim shows up as a hard white hairline
  // along the top edge — so we drop it there (tinted) / keep only a whisper
  // (frost), while web is unchanged.
  const borderColor = isTinted
    ? (onWeb ? "rgba(255,255,255,0.22)" : "transparent") // bright top-rim glass edge (web only)
    : variant === "glass"
      ? (onWeb ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.06)")
      : variant === "outline"
        ? colors.warm.line
        : "transparent";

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
      style={[
        styles.base,
        { backgroundColor: fill, borderColor, opacity: disabled ? 0.5 : 1 },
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
