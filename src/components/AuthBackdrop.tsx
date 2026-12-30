/**
 * Auth background.
 *  - Default (welcome screen): a nebulous, slowly-moving "aurora" of orange,
 *    periwinkle and maroon. On web this is the animated CSS `.ksi-aurora` (see
 *    global.css); on native it falls back to a static maroon + glows.
 *  - `solid`: a flat fill (login & register use the maroon/oxblood ground).
 */
import { createElement } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Rect } from "react-native-svg";
import { colors } from "@/theme/colors";

/** SVG liquid-glass displacement filter referenced by AuthButton's backdrop-filter. */
const GLASS_FILTER_SVG = `<svg width="0" height="0" style="position:absolute"><filter id="ksi-glass" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.009 0.013" numOctaves="2" seed="7" result="n"><animate attributeName="baseFrequency" dur="18s" values="0.009 0.013;0.011 0.015;0.009 0.013" repeatCount="indefinite"/></feTurbulence><feGaussianBlur in="n" stdDeviation="1.3" result="nb"/><feDisplacementMap in="SourceGraphic" in2="nb" scale="34" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;

export function AuthBackdrop({ solid }: { solid?: string }) {
  // Explicit pixel dimensions for the native SVG below: a percentage width on the
  // root <Svg> did not span the full screen on the unfolded fold, leaving the
  // ground painted across only half the width with a hard dark seam down the
  // middle. Sizing it to the window guarantees full coverage.
  const { width, height } = useWindowDimensions();
  if (solid) {
    return (
      <View
        pointerEvents="none"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: solid }}
      />
    );
  }

  // Web: animated aurora via CSS classes (global.css), plus the SVG displacement
  // filter the glass buttons reference in their backdrop-filter (liquid-glass
  // refraction — the baseFrequency drifts for a slow living ripple).
  if (Platform.OS === "web") {
    return createElement(
      "div",
      { className: "ksi-aurora", "aria-hidden": true },
      createElement("div", { className: "ksi-blob ksi-b1", key: "b1" }),
      createElement("div", { className: "ksi-blob ksi-b2", key: "b2" }),
      createElement("div", { className: "ksi-blob ksi-b3", key: "b3" }),
      createElement("div", { className: "ksi-blob ksi-b4", key: "b4" }),
      createElement("div", { className: "ksi-grain", key: "grain" }),
      createElement("div", {
        key: "glassdef",
        style: { position: "absolute", width: 0, height: 0 },
        "aria-hidden": true,
        dangerouslySetInnerHTML: { __html: GLASS_FILTER_SVG },
      }),
    );
  }

  // Native fallback: static maroon ground with soft orange + periwinkle glows.
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.warm.aubergine }}
    >
      <Svg width={width} height={height} style={{ position: "absolute" }}>
        <Defs>
          <RadialGradient id="aur-orange" cx="28%" cy="30%" r="70%">
            <Stop offset="0%" stopColor={colors.warm.orange} stopOpacity={0.6} />
            <Stop offset="100%" stopColor={colors.warm.orange} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="aur-blue" cx="82%" cy="22%" r="60%">
            <Stop offset="0%" stopColor={colors.warm.periwinkle} stopOpacity={0.4} />
            <Stop offset="100%" stopColor={colors.warm.periwinkle} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="aur-deep" cx="60%" cy="90%" r="70%">
            <Stop offset="0%" stopColor="#8A1020" stopOpacity={0.8} />
            <Stop offset="100%" stopColor="#8A1020" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#aur-deep)" />
        <Rect x="0" y="0" width={width} height={height} fill="url(#aur-orange)" />
        <Rect x="0" y="0" width={width} height={height} fill="url(#aur-blue)" />
      </Svg>
    </View>
  );
}
