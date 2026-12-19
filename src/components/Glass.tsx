/**
 * Frosted "liquid glass" surface — the same treatment as the nav pill
 * (src/components/ResponsiveTabBar.tsx), factored out so popover menus, action
 * sheets and dropdowns can share it (Instagram's translucent iOS menus).
 *
 * How it works (layered, so it reads as real frosted glass, not a flat tint):
 * - Native: a BlurView does a real backdrop blur, with a translucent tint of
 *   the theme background layered on top for legibility.
 * - Web: the same BlurView, plus a once-injected `backdrop-filter` rule
 *   (#ksi-glass-pane) that blurs + saturates the content behind the surface.
 * - On top of the blur, both platforms get a soft vertical sheen (bright catch
 *   near the top fading to a faint darkening at the base), a crisp top-edge
 *   catch-light and a hairline inner edge — the depth cues that make a flat
 *   blur read as a curved pane of glass.
 *
 * Usage: give the surface container `overflow: "hidden"` and a border radius,
 * then drop <GlassFill /> in as its first child (it fills the container,
 * behind the content). The sheen/edge layers are radius-agnostic — they clip
 * to whatever rounded, overflow-hidden parent they're dropped into.
 */
import { Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { useColorScheme } from "nativewind";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useThemeColors } from "@/theme/useTheme";

/**
 * Inject (once) the shared refraction filter + the web backdrop-filter rule.
 * The SVG filter id (#ksi-glass-warp) is shared with the nav; we add it only if
 * the nav hasn't already, and never duplicate it.
 */
export function ensureGlassDefs() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  if (!document.getElementById("ksi-glass-defs")) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("id", "ksi-glass-defs");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
    svg.innerHTML = `
      <filter id="ksi-glass-warp" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.009 0.013" numOctaves="2" seed="7" result="n"/>
        <feGaussianBlur in="n" stdDeviation="1.1" result="sn"/>
        <feDisplacementMap in="SourceGraphic" in2="sn" scale="16" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`;
    document.body.appendChild(svg);
  }
  // Menus are large and carry text, so — unlike the small nav pill — they use a
  // clean, heavier blur WITHOUT the #ksi-glass-warp displacement: the refraction
  // throws distracting coloured blotches across a big panel. A deeper frosted
  // blur + a touch of saturation and brightness reads like iOS/Instagram's menu
  // material. Where backdrop-filter is unsupported the opaque tint (set in JS)
  // is the fallback, so the surface stays legible.
  if (!document.getElementById("ksi-glass-menu-style")) {
    const style = document.createElement("style");
    style.id = "ksi-glass-menu-style";
    style.textContent =
      `#ksi-glass-pane{backdrop-filter:blur(30px) saturate(140%) brightness(1.03)!important;-webkit-backdrop-filter:blur(30px) saturate(140%) brightness(1.03)!important;}`;
    document.head.appendChild(style);
  }
}

/**
 * Fills its (rounded, overflow-hidden) parent with the frosted glass: a blurred,
 * saturated backdrop, a translucent theme-background tint, a soft vertical sheen
 * and a top specular catch-light + hairline edge, so it reads as a pane of glass
 * in both light and dark.
 *
 * `tintAlpha` is a 2-char hex alpha (e.g. "b0") for the background tint — raise
 * it for more opacity / legibility, lower it for more see-through glass.
 */
export function GlassFill({ tintAlpha }: { tintAlpha?: string }) {
  const tc = useThemeColors();
  const { colorScheme } = useColorScheme();
  ensureGlassDefs();
  const dark = colorScheme === "dark";
  // A fairly opaque frosted tint so the panel reads as a clean material and text
  // stays crisp — only a hint of the blurred content shows through. This is also
  // the solid fallback where backdrop-filter / native blur is unavailable.
  const alpha = tintAlpha ?? (dark ? "cc" : "d6");
  return (
    <>
      <BlurView
        tint={dark ? "dark" : "light"}
        intensity={48}
        // nativeID → id on web; the injected #ksi-glass-pane rule applies the
        // backdrop blur (same mechanism as the nav's #ksi-nav-glass). Ignored on
        // native, where the BlurView itself does the blur.
        nativeID="ksi-glass-pane"
        style={[StyleSheet.absoluteFill, { backgroundColor: tc.background + alpha }]}
      />
      {/* Vertical sheen: a bright specular catch toward the top easing to a
          faint darkening at the base. This gradient is what sells the "curved
          glass" depth over a flat, uniform blur. Kept subtle so it never fights
          the panel's content. */}
      <Svg
        pointerEvents="none"
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id="ksi-glass-sheen" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#ffffff" stopOpacity={dark ? 0.09 : 0.3} />
            <Stop offset="0.14" stopColor="#ffffff" stopOpacity={dark ? 0.03 : 0.1} />
            <Stop offset="0.5" stopColor="#ffffff" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={dark ? 0.18 : 0.045} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#ksi-glass-sheen)" />
      </Svg>
      {/* A crisp catch-light along the very top edge — the hard specular line
          where light grazes the rim of the glass. */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 1,
          backgroundColor: dark ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.55)",
        }}
      />
      {/* A faint inner hairline just inside the top edge, so the rim reads as
          glass thickness rather than a single drawn line. */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 1,
          left: 0,
          right: 0,
          height: 1,
          backgroundColor: dark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.18)",
        }}
      />
    </>
  );
}
