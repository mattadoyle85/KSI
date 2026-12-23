/**
 * Responsive navigation (custom tab bar).
 * - Narrow (phones / small web): a floating "liquid glass" **pill** at the
 *   bottom — a translucent elio tint over a blurred, refracted backdrop so the
 *   feed warps underneath it as it scrolls (iOS dock feel).
 * - Wide (desktop web ≥ WIDE_BREAKPOINT): a vertical **left rail** (icons +
 *   labels), Instagram-web style. The tab screens pad their content by
 *   RAIL_WIDTH on the left (see (tabs)/_layout.tsx) so nothing sits under it.
 * Both honour the active route (brand orange) and the light/dark theme.
 */
import { useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { BlurView } from "expo-blur";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorScheme } from "nativewind";
import { AppIcon } from "@/components/AppIcon";
import { Avatar } from "@/components/Avatar";
import { CreateSheet } from "@/components/CreateSheet";
import type { IconName } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

export const WIDE_BREAKPOINT = 1000;
export const RAIL_WIDTH = 240;

/** Brand orange for the active tab (the palette's designated active-tab colour). */
const ACTIVE = colors.brand.bright; // #F2623C

/**
 * Web-only "liquid glass" LENS for the nav pill.
 *
 * This genuinely REFRACTS the feed as it scrolls underneath, using an SVG
 * `feTurbulence` → `feDisplacementMap` filter applied through `backdrop-filter`.
 *
 * Why turbulence and not a gradient/edge map: inside `backdrop-filter`, Chromium
 * (and WebKit) renders an `feImage`-based displacement map as ZERO displacement —
 * so the previous gradient-"lens" looked identical to a plain blur (invisible).
 * A `feTurbulence` map is the one kind of displacement that DOES bend the live
 * backdrop as a backdrop-filter. We keep the frequency low (0.008) so the noise
 * reads as a few broad, smooth undulations — a liquid-glass warble across the
 * pane — rather than fine blotchy grain, and the amplitude modest (scale 24) so
 * the feed bends convincingly without smearing the tab icons.
 *
 * Because it is `backdrop-filter`, the effect lives entirely on the GPU
 * compositor and samples the LIVE backdrop every frame (no DOM snapshot), so the
 * feed refracts as it scrolls and scrolling stays smooth even though the nav is
 * always on screen — the same cost class as the plain blur it replaces.
 *
 * Graceful degradation: where url() backdrop-filters aren't supported (Safari)
 * the -webkit- rule falls back to plain blur+saturate, and under
 * `prefers-reduced-motion` we drop the displacement too (a heavier plain frost);
 * in both, the translucent tint + sheen keep the bar reading as glass and legible.
 */
function injectGlassCss() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  if (!document.getElementById("ksi-nav-lens-defs")) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("id", "ksi-nav-lens-defs");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
    // Low-frequency fractal noise = a few broad, smooth undulations (not grain);
    // feDisplacementMap bends the live backdrop by (R,G) → (x,y). A fixed seed
    // keeps the warble stable frame-to-frame so only the scrolling feed moves.
    svg.innerHTML = `
      <filter id="ksi-nav-lens" x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.008" numOctaves="2" seed="7" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="24" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`;
    document.body.appendChild(svg);
  }
  if (!document.getElementById("ksi-glass-style")) {
    const style = document.createElement("style");
    style.id = "ksi-glass-style";
    // Chromium gets the real refraction (blur kept light so the bend reads);
    // the -webkit- rule has no url() so Safari (no url() backdrop-filters) and
    // prefers-reduced-motion fall back to a cleaner plain frost.
    style.textContent =
      `#ksi-nav-glass{backdrop-filter:blur(6px) saturate(165%) brightness(1.04) url(#ksi-nav-lens)!important;-webkit-backdrop-filter:blur(14px) saturate(165%) brightness(1.04)!important;}` +
      `@media (prefers-reduced-motion:reduce){#ksi-nav-glass{backdrop-filter:blur(14px) saturate(165%) brightness(1.04)!important;}}`;
    document.head.appendChild(style);
  }
}
injectGlassCss();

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
  const { colorScheme } = useColorScheme();
  const dark = colorScheme === "dark";
  const wide = width >= WIDE_BREAKPOINT;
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

  // Narrow: floating "liquid glass" pill. A translucent elio tint (near-black in
  // dark, limestone in light) over a blurred + refracted backdrop, with a soft
  // vertical sheen and a top specular edge so it reads as a pane of glass.
  const navTint = dark ? colors.warm.bg : colors.warm.cream; // #0A0A0B / #FAF5F2
  const navAlpha = dark ? "5c" : "7a"; // ~36% / ~48% — see-through enough to warp the feed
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
          // No hard border — the glass reads from its own refraction, a soft
          // specular rim and a lift shadow instead.
          ...Platform.select({
            web: { boxShadow: "inset 0 1px 0.5px rgba(255,255,255,0.5), inset 0 -1px 1.5px rgba(0,0,0,0.12), 0 12px 38px rgba(0,0,0,0.24)" },
            default: { shadowColor: "#000", shadowOpacity: 0.24, shadowRadius: 20, shadowOffset: { width: 0, height: 11 } },
          }),
        }}
      >
        <BlurView
          tint={dark ? "dark" : "light"}
          intensity={64}
          nativeID="ksi-nav-glass"
          style={[StyleSheet.absoluteFill, { backgroundColor: navTint + navAlpha }]}
        />
        {/* Vertical sheen — the curved-glass depth cue over the flat blur. */}
        <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="ksi-nav-sheen" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#ffffff" stopOpacity={dark ? 0.14 : 0.5} />
              <Stop offset="0.5" stopColor="#ffffff" stopOpacity={0} />
              <Stop offset="1" stopColor="#000000" stopOpacity={dark ? 0.22 : 0.06} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#ksi-nav-sheen)" />
        </Svg>
        {/* Crisp top-edge catch-light (native parity with the web inset highlight). */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 12,
            right: 12,
            height: 1,
            backgroundColor: dark ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.6)",
          }}
        />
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
