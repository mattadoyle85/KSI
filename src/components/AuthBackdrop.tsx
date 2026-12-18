/**
 * Auth background — a black ground with a warm orange glow behind the brand,
 * and a soft baby-blue glow above it (the "elio"-style gradient). Pure
 * react-native-svg so it renders identically on web and native.
 */
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Rect } from "react-native-svg";
import { colors } from "@/theme/colors";

export function AuthBackdrop() {
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.warm.bg }}
    >
      <Svg width="100%" height="100%" style={{ position: "absolute" }}>
        <Defs>
          {/* baby-blue glow, up top */}
          <RadialGradient id="glow-blue" cx="50%" cy="8%" r="60%">
            <Stop offset="0%" stopColor={colors.warm.blue} stopOpacity={0.22} />
            <Stop offset="100%" stopColor={colors.warm.blue} stopOpacity={0} />
          </RadialGradient>
          {/* orange glow, behind the brand / mid screen */}
          <RadialGradient id="glow-orange" cx="50%" cy="42%" r="62%">
            <Stop offset="0%" stopColor={colors.warm.orange} stopOpacity={0.55} />
            <Stop offset="55%" stopColor={colors.warm.orange} stopOpacity={0.12} />
            <Stop offset="100%" stopColor={colors.warm.orange} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glow-orange)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glow-blue)" />
      </Svg>
    </View>
  );
}
