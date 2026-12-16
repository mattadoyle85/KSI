/**
 * The frosted Post / Story / Reel / Live switcher that sits pinned near the
 * bottom of every create screen — Instagram's mode selector. Tapping a mode
 * `router.replace`s to that create screen (replace, not push, so the back
 * button leaves the create flow instead of stacking screens).
 *
 * Over the dark full-screen composers (Story/Clip/Live) pass `onDark`; on the
 * themed Post screen leave it off so the labels follow the theme.
 */
import { View, Text, Pressable, StyleSheet, type ViewStyle } from "react-native";
import { router } from "expo-router";
import { GlassFill } from "@/components/Glass";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

export type CreateMode = "post" | "story" | "clip" | "live";

const MODES: { key: CreateMode; label: string; href: string }[] = [
  { key: "post", label: "Post", href: "/create/post" },
  { key: "story", label: "Story", href: "/create/story" },
  { key: "clip", label: "Reel", href: "/create/clip" },
  { key: "live", label: "Live", href: "/create/live" },
];

export function CreateModeSwitcher({
  active,
  onDark = false,
  style,
}: {
  active: CreateMode;
  onDark?: boolean;
  style?: ViewStyle;
}) {
  const tc = useThemeColors();
  const inactiveColor = onDark ? "rgba(255,255,255,0.72)" : tc.muted;

  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignSelf: "center",
          borderRadius: 24,
          overflow: "hidden",
          padding: 4,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: onDark ? "rgba(255,255,255,0.18)" : tc.foreground + "22",
        },
        style,
      ]}
    >
      <GlassFill tintAlpha={onDark ? "55" : undefined} />
      {MODES.map((m) => {
        const on = m.key === active;
        return (
          <Pressable
            key={m.key}
            onPress={() => {
              if (!on) router.replace(m.href as never);
            }}
            hitSlop={6}
            style={{
              paddingHorizontal: 18,
              paddingVertical: 8,
              borderRadius: 20,
              backgroundColor: on ? colors.brand.bright : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: on ? "800" : "600",
                color: on ? colors.brand.deep : inactiveColor,
              }}
            >
              {m.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
