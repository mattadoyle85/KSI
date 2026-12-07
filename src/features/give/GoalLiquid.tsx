/**
 * Goal liquid — a glass tube that fills with liquid to a campaign's progress,
 * inspired by beUI Pro's spending-budget "glass tubes". The fill rises on mount,
 * a wave sloshes across its surface, and the colour warms from green toward gold
 * as it nears the goal; at 100% it's full and gold. Honours reduce-motion.
 */
import { useEffect } from "react";
import { Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

const GREEN = colors.brand.bright;
const GOLD = colors.gold.DEFAULT;
const EASE_OUT = Easing.out(Easing.cubic);

/** A wave that repeats every `w`, drawn across `2w` so a -w shift loops seamlessly. */
function wavePath(w: number) {
  const a = 4; // amplitude
  const mid = a + 1;
  return (
    `M0 ${mid} Q${w * 0.25} ${mid - a} ${w * 0.5} ${mid} Q${w * 0.75} ${mid + a} ${w} ${mid} ` +
    `Q${w * 1.25} ${mid - a} ${w * 1.5} ${mid} Q${w * 1.75} ${mid + a} ${w * 2} ${mid} ` +
    `L${w * 2} 20 L0 20 Z`
  );
}

export function GoalLiquid({ pct, width = 64, height = 140, label }: { pct: number; width?: number; height?: number; label?: string }) {
  const tc = useThemeColors();
  const reduce = useReducedMotion();
  const p = Math.max(0, Math.min(1, pct));
  const liquid = p >= 1 ? GOLD : p >= 0.85 ? "#d9b44a" : GREEN;

  const fill = useSharedValue(reduce ? p : 0);
  const wave = useSharedValue(0);
  useEffect(() => {
    fill.value = reduce ? p : withTiming(p, { duration: 1100, easing: EASE_OUT });
    if (!reduce) wave.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.linear }), -1, false);
  }, [p, reduce]);

  const liquidStyle = useAnimatedStyle(() => ({ height: fill.value * height }));
  const waveStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -wave.value * width }] }));

  return (
    <View style={{ width, height, borderRadius: 18, borderWidth: 2, borderColor: tc.border, backgroundColor: tc.card, overflow: "hidden" }}>
      <Animated.View style={[{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: liquid }, liquidStyle]}>
        {!reduce && p > 0 && p < 1 ? (
          <Animated.View pointerEvents="none" style={[{ position: "absolute", top: -8, left: 0, width: width * 2, height: 20 }, waveStyle]}>
            <Svg width={width * 2} height={20} viewBox={`0 0 ${width * 2} 20`}>
              <Path d={wavePath(width)} fill={liquid} />
            </Svg>
          </Animated.View>
        ) : null}
      </Animated.View>
      {/* Soft glass shine down the left. */}
      <View pointerEvents="none" style={{ position: "absolute", left: 6, top: 8, bottom: 8, width: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.14)" }} />
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: p > 0.55 ? colors.brand.deep : tc.foreground, fontWeight: "800", fontSize: 18 }}>{Math.round(p * 100)}%</Text>
        {label ? <Text style={{ color: p > 0.55 ? colors.brand.deep : tc.muted, fontSize: 10, marginTop: 1 }}>{label}</Text> : null}
      </View>
    </View>
  );
}
