/**
 * Appearance control for the Profile screen: Light / Dark / System. Persists via
 * the theme provider (see src/theme/useTheme.tsx). Works on web + native (no
 * Alert/ActionSheet), so it's usable in the demo too.
 */
import { View, Text, Pressable, StyleSheet } from "react-native";
import { GlassFill } from "@/components/Glass";
import { colors } from "@/theme/colors";
import { useThemeMode, useThemeColors, type ThemeMode } from "@/theme/useTheme";

const MODES: ThemeMode[] = ["light", "dark", "system"];

/**
 * Appearance control: Light / Dark / System. The track is a frosted liquid-glass
 * pill (GlassFill) with a raised glass tab behind the active mode — matching the
 * app's glass system. `showLabel` renders the "Appearance" caption; Settings
 * turns it off because it supplies its own section heading (no duplicate title).
 */
export function ThemeToggle({ showLabel = true }: { showLabel?: boolean }) {
  const { mode, setMode } = useThemeMode();
  const tc = useThemeColors();
  return (
    <View className="gap-2">
      {showLabel ? <Text className="text-xs font-semibold uppercase text-muted">Appearance</Text> : null}
      <View className="flex-row rounded-full p-1 overflow-hidden" style={{ borderWidth: StyleSheet.hairlineWidth, borderColor: tc.border }}>
        <GlassFill tintAlpha="4d" />
        {MODES.map((m) => {
          const active = mode === m;
          return (
            <Pressable
              key={m}
              className="flex-1 items-center py-2 rounded-full overflow-hidden"
              onPress={() => setMode(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              {active ? (
                <View style={[StyleSheet.absoluteFill, { borderRadius: 999, overflow: "hidden" }]}>
                  <GlassFill tintAlpha="d6" />
                </View>
              ) : null}
              <Text className="text-sm font-semibold capitalize" style={{ color: active ? colors.brand.bright : tc.muted }}>
                {m}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
