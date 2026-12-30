/**
 * Glass surface for the floating nav pill — NATIVE (iOS / Android).
 *
 * This is the DEFAULT module (NavGlass.tsx), so it is what Metro bundles on
 * native. The web lens lives in NavGlass.web.tsx and pulls in the react-dom-based
 * `@samasante/liquid-glass`; keeping it in a `.web.tsx` sibling guarantees that
 * library is NEVER imported into the iOS/Android bundle. The same file split keeps
 * `expo-glass-effect` (imported below) out of the web bundle: the web build resolves
 * NavGlass.web.tsx and never touches this file.
 *
 * Two looks, chosen at runtime:
 *  - iOS 26+ (isLiquidGlassAvailable() === true): Apple's REAL Liquid Glass material
 *    via expo-glass-effect's GlassView. The genuine material already carries its own
 *    refraction, depth and edge highlight, so we draw NO fake sheen/catch-light over
 *    it — it is the real thing, not a painted imitation.
 *  - Everything else (older iOS, Android, or any case where the material is
 *    unavailable): the ORIGINAL expo-blur frosted blur, a vertical sheen for
 *    curved-glass depth, and a crisp top catch-light. expo-blur has no refraction to
 *    see through, so it carries a heavier tint than the real material.
 */
import { StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { colors } from "@/theme/colors";

/** The pill's corner radius (matches ResponsiveTabBar's pill) so the material's edge rounds correctly. */
const PILL_RADIUS = 30;

export function NavGlass({ dark }: { dark: boolean }) {
  // iOS 26+ real Liquid Glass. The material refracts the live feed behind the pill
  // and renders its own specular rim, so no hand-painted sheen/catch-light is drawn.
  if (isLiquidGlassAvailable()) {
    return (
      <GlassView
        style={[StyleSheet.absoluteFill, { borderRadius: PILL_RADIUS }]}
        glassEffectStyle="regular"
        // Honour our own theme toggle rather than the system appearance.
        colorScheme={dark ? "dark" : "light"}
        // A whisper of the KSI warm tone so the pill still reads as ours; low enough
        // alpha that the genuine glass refraction stays the star.
        tintColor={(dark ? colors.warm.bg : colors.warm.cream) + "26"}
      />
    );
  }

  // Fallback (older iOS / Android / material unavailable): original expo-blur look.
  const navTint = dark ? colors.warm.bg : colors.warm.cream; // #0A0A0B / #FAF5F2
  const navAlpha = dark ? "5c" : "7a";
  return (
    <>
      <BlurView
        tint={dark ? "dark" : "light"}
        intensity={64}
        // Android's BlurView ignores the parent pill's overflow:hidden, so without
        // its own radius the frosted backing renders as a SQUARE behind the rounded
        // pill. Clip it to the pill shape explicitly.
        style={[StyleSheet.absoluteFill, { backgroundColor: navTint + navAlpha, borderRadius: PILL_RADIUS }]}
      />
      {/* Vertical sheen — the curved-glass depth cue over the flat blur. */}
      <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="ksi-nav-sheen" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#ffffff" stopOpacity={dark ? 0.14 : 0.5} />
            <Stop offset="0.5" stopColor="#ffffff" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={dark ? 0.22 : 0.06} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#ksi-nav-sheen)" />
      </Svg>
      {/* Crisp top-edge catch-light. */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 12,
          right: 12,
          height: 1,
          backgroundColor: dark ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.6)",
        }}
      />
    </>
  );
}
