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
 * Web-only "liquid glass" for the nav pill — a CLEAR glass lens, not a frost.
 *
 * Modelled on the reference liquid-glass lab (liquidglass.pavlonekrasov.com):
 * the glassiness comes from CLARITY plus a thin bright rim and a live refraction,
 * NOT from a heavy blur. So the blur is kept tiny (~2px) and a gentle feTurbulence
 * displacement in the backdrop-filter gives a soft, living "liquid" ripple as the
 * feed scrolls underneath — you can read the feed through the bar.
 *
 * Why feTurbulence (not an feImage gradient map): feTurbulence is generated inside
 * the filter, so — unlike an feImage whose data: URI a page Content-Security-Policy
 * can block, silently killing the displacement — it ALWAYS renders, and it stays
 * on the GPU compositor so it's cheap and smooth over the always-on scrolling feed.
 *
 * Graceful degradation: Safari/WebKit ignore url() in backdrop-filter, so the
 * -webkit- rule falls back to the clean clear glass (no ripple); the translucent
 * tint keeps the bar legible where backdrop-filter is unavailable; and under
 * prefers-reduced-motion the animation is dropped so the ripple is frozen.
 */
function injectGlassCss() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const reduceMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.getElementById("ksi-nav-ripple-defs")) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("id", "ksi-nav-ripple-defs");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
    // feTurbulence → a soft noise field → a gentle displacement of the backdrop.
    // The <animate> slowly evolves the field for a living ripple; it's omitted for
    // reduced-motion users, leaving a frozen, static refraction.
    const animate = reduceMotion
      ? ""
      : `<animate attributeName="seed" from="0" to="24" dur="14s" repeatCount="indefinite"/>`;
    svg.innerHTML = `
      <filter id="ksi-nav-ripple" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.009 0.016" numOctaves="2" seed="4" result="noise">${animate}</feTurbulence>
        <feGaussianBlur in="noise" stdDeviation="0.6" result="sn"/>
        <feDisplacementMap in="SourceGraphic" in2="sn" scale="14" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`;
    document.body.appendChild(svg);
  }
  if (!document.getElementById("ksi-glass-style")) {
    const style = document.createElement("style");
    style.id = "ksi-glass-style";
    // Tiny blur + a saturation lift = clear glass; url(#ksi-nav-ripple) adds the
    // liquid refraction in Chromium. Safari drops the url() → clean clear glass.
    style.textContent =
      `#ksi-nav-glass{backdrop-filter:blur(2px) saturate(1.5) brightness(1.04) url(#ksi-nav-ripple)!important;-webkit-backdrop-filter:blur(2px) saturate(1.5) brightness(1.04)!important;}`;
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

  // Narrow: floating CLEAR "liquid glass" pill. Only a faint elio tint (near-black
  // in dark, limestone in light) over the lightly-blurred, refracted backdrop — so
  // the feed reads THROUGH the bar — plus a soft sheen and a thin bright rim so it
  // still reads as a pane of glass. (The tint also keeps the bar legible where
  // backdrop-filter is unavailable.)
  const navTint = dark ? colors.warm.bg : colors.warm.cream; // #0A0A0B / #FAF5F2
  // Web gets the clear tint (its backdrop-filter does the glass); NATIVE keeps its
  // original heavier tint (~36%/48%) since expo-blur has no refraction to see through.
  const navAlpha =
    Platform.OS === "web" ? (dark ? "2b" : "47") : dark ? "5c" : "7a";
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
          // No hard outline (that reads as a box). A top catch-light, a whisper-thin
          // bright rim and a lift shadow give the glass its edge instead.
          ...Platform.select({
            web: { boxShadow: "inset 0 1px 0.5px rgba(255,255,255,0.55), inset 0 0 0 0.5px rgba(255,255,255,0.12), inset 0 -2px 3px rgba(0,0,0,0.1), 0 10px 30px rgba(0,0,0,0.26)" },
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
