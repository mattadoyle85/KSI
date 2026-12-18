/**
 * Auth background.
 *  - Default (welcome screen): a nebulous, slowly-moving "aurora" of orange,
 *    periwinkle and maroon. On web this is the animated CSS `.ksi-aurora` (see
 *    global.css); on native it falls back to a static maroon + glows.
 *  - `solid`: a flat fill (login & register use the maroon/oxblood ground).
 */
import { createElement } from "react";
import { Platform, View } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Rect } from "react-native-svg";
import { colors } from "@/theme/colors";

export function AuthBackdrop({ solid }: { solid?: string }) {
  if (solid) {
    return (
      <View
        pointerEvents="none"
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: solid }}
      />
    );
  }

  // Web: animated aurora via CSS classes (global.css).
  if (Platform.OS === "web") {
    return createElement(
      "div",
      { className: "ksi-aurora", "aria-hidden": true },
      createElement("div", { className: "ksi-blob ksi-b1", key: "b1" }),
      createElement("div", { className: "ksi-blob ksi-b2", key: "b2" }),
      createElement("div", { className: "ksi-blob ksi-b3", key: "b3" }),
      createElement("div", { className: "ksi-blob ksi-b4", key: "b4" }),
      createElement("div", { className: "ksi-grain", key: "grain" }),
    );
  }

  // Native fallback: static maroon ground with soft orange + periwinkle glows.
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.warm.aubergine }}
    >
      <Svg width="100%" height="100%" style={{ position: "absolute" }}>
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
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#aur-deep)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#aur-orange)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#aur-blue)" />
      </Svg>
    </View>
  );
}
