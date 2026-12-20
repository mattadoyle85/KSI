/**
 * Verified badge — a proper blue scalloped seal with a white check inside,
 * the Instagram/Twitter convention. A single shared component so every surface
 * (feed, profile, search, Trust Center hero, comments) renders the same badge
 * instead of the plain blue blob the filled `verified` Lucide glyph produced.
 *
 * Drawn with SVG so it stays crisp at any size and the check reads white on the
 * blue seal (a filled Lucide BadgeCheck tinted the check the same colour as the
 * seal, making it invisible).
 */
import Svg, { Path } from "react-native-svg";
import { colors } from "@/theme/colors";

// Classic scalloped verification seal + a centred check, on a 24×24 grid.
const SEAL =
  "M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z";
const CHECK = "M9.86 17.19l-3.6-3.59 1.47-1.47 2.13 2.12 4.91-4.91 1.47 1.48z";

export function VerifiedBadge({ size = 14, color = colors.verified }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Verified">
      <Path d={SEAL} fill={color} />
      <Path d={CHECK} fill={colors.white} />
    </Svg>
  );
}
