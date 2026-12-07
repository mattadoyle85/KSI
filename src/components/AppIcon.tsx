/**
 * App icon — renders a Lucide icon (lucide.dev) by semantic name, the same on
 * every platform. `filled` fills the shape for active states (liked heart, saved
 * bookmark, etc.); otherwise it's a clean outline stroke.
 */
import type { ColorValue } from "react-native";
import { LUCIDE, type IconName } from "./icons";

export function AppIcon({
  name,
  size = 24,
  color,
  filled,
  strokeWidth = 2,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
  filled?: boolean;
  /** Outline weight; bump it slightly for an emphasised (e.g. active) icon. */
  strokeWidth?: number;
}) {
  const Icon = LUCIDE[name];
  const c = (color as string) ?? "currentColor";
  return <Icon size={size} color={c} strokeWidth={strokeWidth} fill={filled ? c : "none"} />;
}
