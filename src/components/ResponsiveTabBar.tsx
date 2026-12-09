/**
 * Responsive navigation (custom tab bar).
 * - Narrow (phones / small web): a flat, full-width **bottom bar** flush to the
 *   screen edge with a hairline top divider — the Instagram iOS treatment.
 * - Wide (desktop web ≥ WIDE_BREAKPOINT): a vertical **left rail** (icons +
 *   labels), Instagram-web style. The tab screens pad their content by
 *   RAIL_WIDTH on the left (see (tabs)/_layout.tsx) so nothing sits under it.
 * Both honour the active route and the light/dark theme.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { Avatar } from "@/components/Avatar";
import { CreateSheet } from "@/components/CreateSheet";
import type { IconName } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { useThemeColors } from "@/theme/useTheme";

export const WIDE_BREAKPOINT = 1000;
export const RAIL_WIDTH = 240;

const META: Record<string, { icon: IconName; label: string }> = {
  index: { icon: "home", label: "Home" },
  search: { icon: "search", label: "Search" },
  create: { icon: "create", label: "Create" },
  clips: { icon: "clips", label: "Clips" },
  profile: { icon: "profile", label: "Profile" },
};
const ORDER = ["index", "search", "create", "clips", "profile"];

/** Minimal shape of the custom-tab-bar props we use (expo-router nests the full types). */
type TabBarProps = {
  state: { index: number; routes: Array<{ key: string; name: string }> };
  navigation: {
    emit: (e: { type: "tabPress"; target: string; canPreventDefault: boolean }) => { defaultPrevented: boolean };
    navigate: (name: string) => void;
  };
};

export function ResponsiveTabBar({ state, navigation }: TabBarProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tc = useThemeColors();
  const wide = width >= WIDE_BREAKPOINT;
  const activeName = state.routes[state.index]?.name;
  const { user } = useAuth();
  const me = { id: user?.id ?? "demo", name: user?.name ?? "Demo User", handle: "you" };

  // The profile tab shows the account's avatar (like Instagram): a thin ring is
  // drawn around it when active. Everything else is a glyph — the active tab is
  // shown by filling the home glyph and a slightly heavier stroke (filling some
  // Lucide glyphs — e.g. Film — turns them into unreadable solid shapes, so
  // Search/Clips stay outlines).
  const glyph = (name: string, size: number, active: boolean) => {
    if (name === "profile") {
      return (
        <View
          style={{
            borderRadius: 999,
            borderWidth: active ? 2 : 0,
            borderColor: tc.foreground,
            padding: active ? 1.5 : 0,
          }}
        >
          <Avatar author={me} size={size} />
        </View>
      );
    }
    return (
      <AppIcon
        name={META[name].icon}
        size={size}
        color={tc.foreground}
        filled={name === "index" && active}
        strokeWidth={active ? 2.3 : 1.9}
      />
    );
  };

  const [createOpen, setCreateOpen] = useState(false);

  const go = (name: string) => {
    // The + opens a slide-up Create sheet (Instagram-style) rather than a screen.
    if (name === "create") {
      setCreateOpen(true);
      return;
    }
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
    if (name !== activeName && !event.defaultPrevented) navigation.navigate(route.name);
  };

  const sheet = <CreateSheet visible={createOpen} onClose={() => setCreateOpen(false)} />;

  if (wide) {
    return (
      <>
      <View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          width: RAIL_WIDTH,
          backgroundColor: tc.background,
          borderRightColor: tc.border,
          borderRightWidth: StyleSheet.hairlineWidth,
          paddingTop: insets.top + 20,
          paddingHorizontal: 12,
        }}
      >
        <Text
          style={{ fontFamily: "YoungSerif_400Regular", fontSize: 24, color: tc.foreground, paddingHorizontal: 12, marginBottom: 28 }}
          numberOfLines={1}
        >
          Kingdom Seed
        </Text>
        {ORDER.map((name) => {
          const active = name === activeName;
          return (
            <Pressable
              key={name}
              onPress={() => go(name)}
              style={({ hovered }: any) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 16,
                paddingVertical: 12,
                paddingHorizontal: 12,
                borderRadius: 12,
                backgroundColor: hovered ? tc.foreground + "0d" : "transparent",
              })}
            >
              {glyph(name, 26, active)}
              <Text style={{ fontSize: 16, color: tc.foreground, fontWeight: active ? "700" : "500" }}>{META[name].label}</Text>
            </Pressable>
          );
        })}
      </View>
      {sheet}
      </>
    );
  }

  // Narrow: a flat, full-width bottom bar (Instagram iOS). Flush to the bottom
  // edge with a hairline top divider; icons are evenly spread and sit above the
  // home-indicator safe area.
  return (
    <>
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: tc.background,
        borderTopColor: tc.border,
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: 10,
        paddingBottom: Math.max(insets.bottom, 10),
      }}
    >
      {ORDER.map((name) => (
        <Pressable
          key={name}
          onPress={() => go(name)}
          hitSlop={6}
          style={{ flex: 1, alignItems: "center", justifyContent: "center", height: 30 }}
        >
          {glyph(name, 26, name === activeName)}
        </Pressable>
      ))}
    </View>
    {sheet}
    </>
  );
}
