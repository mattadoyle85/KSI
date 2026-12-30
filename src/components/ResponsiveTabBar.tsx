/**
 * Responsive navigation (custom tab bar). Three bands, by window width:
 * - Phones (< RAIL_BREAKPOINT): a floating "liquid glass" **pill** at the
 *   bottom — a translucent elio tint over a blurred, refracted backdrop so the
 *   feed warps underneath it as it scrolls (iOS dock feel).
 * - Unfolded foldables / small tablets (≥ RAIL_BREAKPOINT) and desktop
 *   (≥ WIDE_BREAKPOINT): a vertical **left rail** (icons + labels),
 *   Instagram-web style. The tab screens pad their content by RAIL_WIDTH on the
 *   left (see (tabs)/_layout.tsx) so nothing sits under it. The difference
 *   between those two bands is the feed only (the suggestions column appears at
 *   WIDE_BREAKPOINT — see (tabs)/index.tsx); the rail itself is identical.
 * Both honour the active route (brand orange) and the light/dark theme.
 */
import { useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { Avatar } from "@/components/Avatar";
import { CreateSheet } from "@/components/CreateSheet";
import { NavGlass } from "@/components/NavGlass";
import type { IconName } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";

// Show the suggestions column only this wide — rail (240) + 20 gutter + feed
// (470) + 32 gap + suggestions (320) + 20 gutter ≈ 1102, so below this there
// isn't room for the sidebar.
export const WIDE_BREAKPOINT = 1100;
// Switch from the floating pill to the left rail at this width. An unfolded
// foldable / small tablet lands at or above this and gets the rail + a single
// centred feed column instead of a stranded phone layout.
//
// Device note: the iPhone Duo's unfolded inner screen reports ~1314pt in the
// simulator, but real foldables report a range of narrower widths when the OS
// keeps the app portrait, and an earlier 820 threshold left some of them (incl.
// a real Duo on test) stuck in the phone layout. 600 reliably catches every
// tablet/fold-class screen while staying FAR above any phone in portrait
// (largest ≈ 440pt, and phones are orientation-locked to portrait), so real
// phones are unaffected.
export const RAIL_BREAKPOINT = 600;
export const RAIL_WIDTH = 240;

/** Brand orange for the active tab (the palette's designated active-tab colour). */
const ACTIVE = colors.brand.bright; // #F2623C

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
  const { scheme } = useThemeMode();
  const dark = scheme === "dark";
  // The rail shows across both wide bands (foldable + desktop); only the feed's
  // suggestions column is gated higher (WIDE_BREAKPOINT), in (tabs)/index.tsx.
  const wide = width >= RAIL_BREAKPOINT;
  const activeName = state.routes[state.index]?.name;
  const { user } = useAuth();
  // Carry the real profile photo so the nav shows the user's avatar (sidebar +
  // profile tab) instead of falling back to "MD" initials; initials only when
  // there genuinely is no photo.
  const me = {
    id: user?.id ?? "demo",
    name: user?.name ?? "Demo User",
    handle: user?.handle ?? "you",
    avatarUrl: user?.avatarUrl,
    verified: user?.verified,
  };

  // The profile tab shows the account's avatar (like Instagram), everything else
  // an icon. Icons stay as outlines (filling some Lucide glyphs — e.g. Film —
  // turns them into unreadable solid shapes); the active tab reads from the brand
  // orange glyph + the highlighted rounded background behind it.
  const glyph = (name: string, size: number, active: boolean) =>
    name === "profile" ? (
      <Avatar author={me} size={size + 4} ring={active ? "brand" : "none"} />
    ) : (
      <AppIcon
        name={META[name].icon}
        size={size}
        color={active ? ACTIVE : tc.foreground}
        strokeWidth={active ? 2.5 : 2}
      />
    );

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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, marginBottom: 28 }}>
          <Image
            source={require("../../assets/icon-ks.png")}
            style={{ width: 34, height: 34, borderRadius: 9 }}
            resizeMode="contain"
          />
          <Text style={{ fontFamily: "Roslindale_DisplaySemiBold", fontSize: 24, color: tc.foreground }} numberOfLines={1}>
            Kingdom Seed
          </Text>
        </View>
        {ORDER.map((name) => {
          const active = name === activeName;
          return (
            <Pressable
              key={name}
              onPress={() => go(name)}
              accessibilityRole="button"
              accessibilityLabel={META[name].label}
              accessibilityState={{ selected: active }}
              style={({ hovered }: any) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 16,
                paddingVertical: 12,
                paddingHorizontal: 12,
                borderRadius: 12,
                backgroundColor: active
                  ? colors.brand.DEFAULT + "14"
                  : hovered
                    ? tc.foreground + "0d"
                    : "transparent",
              })}
            >
              {glyph(name, 26, active)}
              <Text
                style={{
                  fontSize: 16,
                  color: active ? ACTIVE : tc.foreground,
                  fontWeight: active ? "700" : "500",
                }}
              >
                {META[name].label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {sheet}
      </>
    );
  }

  // Narrow: floating "liquid glass" pill. The glass SURFACE lives in NavGlass
  // (web: a true @samasante/liquid-glass refracting lens that bends the live feed;
  // native: the original expo-blur frost). Here we own only the pill's shape, its
  // lift shadow, and the tab row that sits crisp on top of the glass.
  return (
    <>
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", paddingBottom: insets.bottom + 8 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          height: 60,
          paddingHorizontal: 8,
          borderRadius: 30,
          overflow: "hidden",
          // No hard outline (that reads as a box) — the glass edge (rim, catch-light)
          // is drawn inside NavGlass; the container adds only the lift shadow below.
          ...Platform.select({
            // The web lens (NavGlass) draws its own bright rim + specular highlight,
            // so the container needs only the outer lift shadow. Native keeps its
            // original shadow (its frost has no rim of its own).
            web: { boxShadow: "0 10px 30px rgba(0,0,0,0.26)" },
            default: { shadowColor: "#000", shadowOpacity: 0.24, shadowRadius: 20, shadowOffset: { width: 0, height: 11 } },
          }),
        }}
      >
        <NavGlass dark={dark} />
        {ORDER.map((name) => {
          const active = name === activeName;
          return (
            <Pressable key={name} onPress={() => go(name)} hitSlop={4} accessibilityRole="button" accessibilityLabel={META[name].label} accessibilityState={{ selected: active }} style={{ width: 52, alignItems: "center", justifyContent: "center" }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: active ? colors.brand.DEFAULT + "26" : "transparent",
                }}
              >
                {glyph(name, 24, active)}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
    {sheet}
    </>
  );
}
