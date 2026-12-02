/**
 * iOS icon — renders true Apple SF Symbols via expo-symbols. Metro picks this
 * file over AppIcon.tsx on iOS. Falls back to the vector-icon implementation
 * for any symbol that isn't available.
 */
import { SymbolView, type SymbolViewProps } from "expo-symbols";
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
  const sf = (filled && e.sfFill ? e.sfFill : e.sf) as SymbolViewProps["name"];
  return (
    <SymbolView
      name={sf}
      size={size}
      tintColor={color as string}
      resizeMode="scaleAspectFit"
      type="monochrome"
    />
  );
}
