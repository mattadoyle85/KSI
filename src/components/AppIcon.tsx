/**
 * Cross-platform icon (web / Android). Uses @expo/vector-icons as the fallback
 * for the Apple SF Symbols rendered on iOS (see AppIcon.ios.tsx). Same props on
 * every platform so call sites never branch.
 */
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { ColorValue } from "react-native";
import { ICONS, type IconName } from "./icons";

export function AppIcon({
  name,
  size = 24,
  color,
  filled,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
  filled?: boolean;
}) {
  const e = ICONS[name];
  const vName = (filled && e.vFill ? e.vFill : e.v) as never;
  const common = { size, color: color as string };
  return e.lib === "mci" ? (
    <MaterialCommunityIcons name={vName} {...common} />
  ) : (
    <Ionicons name={vName} {...common} />
  );
}
