/**
 * AuthButton (web). Every variant renders the real WebGL liquid-glass button
 * from liquidglass.onemorethink.dev (vendored under ./liquid-glass) — it swells
 * under the pointer, grows on press, and refracts the aurora behind it. Native
 * keeps the shared styled pill (AuthButtonBase).
 *
 * The glass engine is WebGL2 + DOM only, so it is lazy-imported and rendered
 * only after mount: the static web export (and the first paint) show the base
 * pill, then the glass swaps in client-side. Native never loads any of this.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { colors } from "@/theme/colors";
import { AuthButtonBase, type AuthButtonProps, type AuthButtonVariant } from "./AuthButtonBase";

export type { AuthButtonProps, AuthButtonVariant } from "./AuthButtonBase";

const GlassButton = lazy(() =>
  import("./liquid-glass/glass-button").then((m) => ({ default: m.GlassButton })),
);

// Per-variant glass: material="tinted" takes the tint from the button's own CSS
// background. Colours mirror the native pill — primary is the DARK maroon CTA
// (not a bright tint), the socials/outline are translucent dark glass so the
// aurora refracts through while cream text/icons stay legible.
const GLASS: Record<AuthButtonVariant, { bg: string; color: string }> = {
  primary: { bg: "#3A0A18", color: colors.warm.cream }, // dark maroon/oxblood
  blue: { bg: colors.warm.blue, color: colors.warm.ink },
  gold: { bg: colors.gold.DEFAULT, color: colors.warm.ink },
  glass: { bg: "rgba(20,10,12,0.5)", color: colors.warm.cream }, // dark frosted
  outline: { bg: "rgba(20,10,12,0.28)", color: colors.warm.cream },
};

export function AuthButton(props: AuthButtonProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { label, onPress, busy, disabled, icon, accessibilityLabel, variant = "outline" } = props;

  // Apple HIG: "Keep the number of prominent buttons to one or two per view" and
  // give the remaining options "a less prominent style." So the raised WebGL
  // liquid-glass is reserved for the primary actions (Log in / Create account);
  // the social sign-in and outline buttons use the flat styled pill — present
  // but quieter, not bulbous glass. Also: before mount / during static export we
  // must render the base pill so first paint never touches WebGL.
  const prominent = variant === "primary" || variant === "blue" || variant === "gold";
  if (!mounted || !prominent) return <AuthButtonBase {...props} />;

  const cfg = GLASS[variant];
  return (
    <Suspense fallback={<AuthButtonBase {...props} />}>
      <GlassButton
        material="tinted"
        size="xl"
        icon={icon}
        iconPosition="start"
        onClick={onPress}
        disabled={disabled || busy}
        aria-label={accessibilityLabel ?? label}
        style={{
          background: cfg.bg,
          color: cfg.color,
          width: "100%",
          height: 52,
          borderRadius: 999,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          fontSize: 16,
          fontWeight: 700,
        }}
      >
        {busy ? "…" : label}
      </GlassButton>
    </Suspense>
  );
}
