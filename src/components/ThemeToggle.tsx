/**
 * Appearance control for the Profile screen: Light / Dark / System. Persists via
 * the theme provider (see src/theme/useTheme.tsx). Works on web + native (no
 * Alert/ActionSheet), so it's usable in the demo too.
 */
import { View, Text, Pressable } from "react-native";
import { useThemeMode, useThemeColors, type ThemeMode } from "@/theme/useTheme";

const MODES: ThemeMode[] = ["light", "dark", "system"];

export function ThemeToggle() {
  const { mode, setMode } = useThemeMode();
  const tc = useThemeColors();
  return (
    <View className="gap-2">
      <Text className="text-xs font-semibold uppercase text-muted">Appearance</Text>
      <View className="flex-row bg-foreground/5 rounded-full p-1">
        {MODES.map((m) => {
          const active = mode === m;
          return (
            <Pressable
              key={m}
              className="flex-1 items-center py-2 rounded-full"
              style={active ? { backgroundColor: tc.card } : undefined}
              onPress={() => setMode(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text className="text-sm font-semibold capitalize" style={{ color: active ? tc.foreground : tc.muted }}>
                {m}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
