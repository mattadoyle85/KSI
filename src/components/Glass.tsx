/**
 * Frosted "liquid glass" surface — the same treatment as the nav pill
 * (src/components/ResponsiveTabBar.tsx), factored out so popover menus, action
 * sheets and dropdowns can share it (Instagram's translucent iOS menus).
 *
 * How it works:
 * - Native: a BlurView does a real backdrop blur, with a translucent tint of
 *   the theme background layered on top for legibility.
 * - Web: the same BlurView, plus a once-injected SVG displacement filter
 *   (#ksi-glass-warp) applied via backdrop-filter so the content behind the
 *   surface is refracted (warped) and saturated — identical to the nav glass.
 *
 * Usage: give the surface container `overflow: "hidden"` and a border radius,
 * then drop <GlassFill /> in as its first child (it fills the container,
 * behind the content).
 */
import { Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { useColorScheme } from "nativewind";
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
  // throws distracting coloured blotches across a big panel. A plain frosted
  // blur + a touch of saturation reads like iOS/Instagram's menu material.
  if (!document.getElementById("ksi-glass-menu-style")) {
    const style = document.createElement("style");
    style.id = "ksi-glass-menu-style";
    style.textContent =
      `#ksi-glass-pane{backdrop-filter:blur(28px) saturate(135%)!important;-webkit-backdrop-filter:blur(28px) saturate(135%)!important;}`;
    document.head.appendChild(style);
  }
}

/**
 * Fills its (rounded, overflow-hidden) parent with the frosted glass: a blurred,
 * refracted backdrop plus a translucent theme-background tint and a soft top
 * specular highlight so it reads as a glass panel in both light and dark.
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
  // stays crisp — only a hint of the blurred content shows through.
  const alpha = tintAlpha ?? (dark ? "cc" : "d6");
  return (
    <>
      <BlurView
        tint={dark ? "dark" : "light"}
        intensity={48}
        // nativeID → id on web; the injected #ksi-glass-pane rule applies the warp
        // backdrop-filter (same mechanism as the nav's #ksi-nav-glass). Ignored on
        // native, where the BlurView itself does the blur.
        nativeID="ksi-glass-pane"
        style={[StyleSheet.absoluteFill, { backgroundColor: tc.background + alpha }]}
      />
      {/* A whisper of a catch-light along the very top edge — kept faint so it
          reads as sheen, not a hard white line. */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 1,
          backgroundColor: dark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.35)",
        }}
      />
    </>
  );
}
