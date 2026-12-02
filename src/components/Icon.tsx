import { Text, type TextProps, type ColorValue } from "react-native";

/**
 * Material Symbols glyph renderer. The original app bundled the Material Symbols
 * font; we load it in src/theme/fonts.ts. Pass the ligature name (e.g. "home",
 * "favorite", "volunteer_activism").
 */
export function Icon({
  name,
  size = 24,
  color,
  style,
  ...rest
}: {
  name: string;
  size?: number;
  color?: ColorValue;
} & TextProps) {
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: "MaterialSymbols_400Regular", fontSize: size, color },
        style,
      ]}
    >
      {name}
    </Text>
  );
}
