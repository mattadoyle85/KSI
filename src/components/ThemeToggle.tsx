/**
 * Appearance control for the Profile screen: Light / Dark / System. Persists via
 * the theme provider (see src/theme/useTheme.tsx). Works on web + native (no
 * Alert/ActionSheet), so it's usable in the demo too.
 */
import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Animated } from "react-native";
import { useThemeMode, useThemeColors, type ThemeMode } from "@/theme/useTheme";

const MODES: ThemeMode[] = ["light", "dark", "system"];
const LABELS: Record<ThemeMode, string> = { light: "Light", dark: "Dark", system: "System" };

// Inset padding between the track edge and the sliding thumb.
const PAD = 3;

/**
 * Appearance control: a native-feeling iOS segmented control. A subtly inset,
 * translucent-grey track holds a single rounded "thumb" that slides behind the
 * active mode with a soft elevation shadow; selected text sits at full
 * foreground contrast, unselected at muted. Neutral surfaces (no brand tint)
 * keep it crisp and legible in both light and dark mode — the flatter look
 * replaces the old frosted-glass pill. `showLabel` renders the "Appearance"
 * caption; Settings turns it off because it supplies its own section heading.
 */
export function ThemeToggle({ showLabel = true }: { showLabel?: boolean }) {
  const { mode, setMode, scheme } = useThemeMode();
  const tc = useThemeColors();
  const dark = scheme === "dark";

  // Translucent neutral grey reads as "recessed" on any surface (card or page),
  // the way UISegmentedControl floats over whatever is behind it.
  const trackBg = dark ? "rgba(120,120,128,0.32)" : "rgba(120,120,128,0.12)";
  // Solid lifted surface for the active segment: white on light, a mid grey on
  // dark — both let foreground-colour text sit crisply on top.
  const thumbBg = dark ? "#636366" : "#ffffff";

  const [trackW, setTrackW] = useState(0);
  const segW = trackW > 0 ? (trackW - PAD * 2) / MODES.length : 0;
  const index = Math.max(0, MODES.indexOf(mode));
  const tx = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(tx, {
      toValue: index * segW,
      useNativeDriver: true,
      bounciness: 0,
      speed: 18,
    }).start();
  }, [index, segW, tx]);

  return (
    <View className="gap-2">
      {showLabel ? <Text className="text-xs font-semibold uppercase text-muted">Appearance</Text> : null}
      <View
        className="flex-row rounded-full"
        style={{ padding: PAD, backgroundColor: trackBg }}
        onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
      >
        {segW > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: PAD,
              bottom: PAD,
              left: PAD,
              width: segW,
              borderRadius: 999,
              backgroundColor: thumbBg,
              transform: [{ translateX: tx }],
              shadowColor: "#000",
              shadowOpacity: dark ? 0.44 : 0.12,
              shadowRadius: 3,
              shadowOffset: { width: 0, height: 1 },
              elevation: 2,
            }}
          />
        ) : null}
        {MODES.map((m) => {
          const active = mode === m;
          return (
            <Pressable
              key={m}
              className="flex-1 items-center justify-center py-2 rounded-full"
              onPress={() => setMode(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text className="text-sm font-semibold" style={{ color: active ? tc.foreground : tc.muted }}>
                {LABELS[m]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
