/**
 * Glass surface for the floating nav pill — NATIVE (iOS / Android).
 *
 * This is the DEFAULT module (NavGlass.tsx), so it is what Metro bundles on
 * native. The web lens lives in NavGlass.web.tsx and pulls in the react-dom-based
 * `@samasante/liquid-glass`; keeping it in a `.web.tsx` sibling guarantees that
 * library is NEVER imported into the iOS/Android bundle.
 *
 * Native keeps its original look exactly: an expo-blur frosted blur, a vertical
 * sheen for curved-glass depth, and a crisp top catch-light. expo-blur has no
 * refraction to see through, so it carries a heavier tint than the web lens.
 */
import { StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { colors } from "@/theme/colors";

export function NavGlass({ dark }: { dark: boolean }) {
  const navTint = dark ? colors.warm.bg : colors.warm.cream; // #0A0A0B / #FAF5F2
  const navAlpha = dark ? "5c" : "7a";
  return (
    <>
      <BlurView
        tint={dark ? "dark" : "light"}
        intensity={64}
        style={[StyleSheet.absoluteFill, { backgroundColor: navTint + navAlpha }]}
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
