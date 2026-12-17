/**
 * Colourful glow backdrop for the auth screens. Liquid-glass only reads as glass
 * when there's something colourful behind it to tint and refract — a flat
 * background makes frosted buttons look like dull pills. This paints a deep base
 * with a few soft radial colour glows (brand mint + gold, plus teal/indigo for
 * that "liquid glass" demo feel) and a gentle dark scrim to keep text legible.
 *
 * Pure react-native-svg so it renders identically on native and web.
 */
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Circle } from "react-native-svg";

type Glow = { id: string; color: string; cx: string; cy: string; r: string; opacity: number };

const GLOWS: Glow[] = [
  { id: "g-mint", color: "#34d399", cx: "22%", cy: "20%", r: "45%", opacity: 0.55 },
  { id: "g-teal", color: "#22d3ee", cx: "84%", cy: "16%", r: "40%", opacity: 0.45 },
  { id: "g-gold", color: "#e0b63a", cx: "82%", cy: "72%", r: "46%", opacity: 0.5 },
  { id: "g-indigo", color: "#6366f1", cx: "16%", cy: "84%", r: "48%", opacity: 0.55 },
];

export function AuthBackdrop() {
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#0a1222" }}
    >
      <Svg width="100%" height="100%" style={{ position: "absolute" }}>
        <Defs>
          {GLOWS.map((g) => (
            <RadialGradient key={g.id} id={g.id} cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={g.color} stopOpacity={g.opacity} />
              <Stop offset="100%" stopColor={g.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {GLOWS.map((g) => (
          <Circle key={g.id} cx={g.cx} cy={g.cy} r={g.r} fill={`url(#${g.id})`} />
        ))}
      </Svg>
      {/* Dark scrim so glass edges and text stay crisp over the glows. */}
      <View
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(6,10,20,0.32)" }}
      />
    </View>
  );
}
