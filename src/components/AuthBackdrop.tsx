/**
 * Flat dark background for the auth screens. (Previously a colourful multi-glow
 * "liquid glass" backdrop — removed in favour of a clean solid fill.)
 */
import { View } from "react-native";
import { colors } from "@/theme/colors";

export function AuthBackdrop() {
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.canvas.dark }}
    />
  );
}
