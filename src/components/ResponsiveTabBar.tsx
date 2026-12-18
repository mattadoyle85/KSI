/**
 * Responsive navigation (custom tab bar).
 * - Narrow (phones / small web): a floating frosted-glass **pill** at the bottom.
 * - Wide (desktop web ≥ WIDE_BREAKPOINT): a vertical **left rail** (icons +
 *   labels), Instagram-web style. The tab screens pad their content by
 *   RAIL_WIDTH on the left (see (tabs)/_layout.tsx) so nothing sits under it.
 * Both honour the active route and the light/dark theme.
 */
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorScheme } from "nativewind";
import { AppIcon } from "@/components/AppIcon";
import { Avatar } from "@/components/Avatar";
import { CreateSheet } from "@/components/CreateSheet";
import type { IconName } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { useThemeColors } from "@/theme/useTheme";

export const WIDE_BREAKPOINT = 1000;
export const RAIL_WIDTH = 240;

/**
 * Web-only "liquid glass": an SVG displacement filter that refracts (warps) the
 * content behind the nav pill, applied via backdrop-filter, plus saturation so
 * colours bleed through. Injected once. Where backdrop url() filters aren't
 * supported (e.g. some Safari builds) it degrades to the blur+saturate glass.
 */
function injectGlassCss() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  if (document.getElementById("ksi-glass-defs")) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("id", "ksi-glass-defs");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
  svg.innerHTML = `
    <filter id="ksi-glass-warp" x="-20%" y="-20%" width="140%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.009 0.013" numOctaves="2" seed="7" result="n"/>
      <feGaussianBlur in="n" stdDeviation="1.1" result="sn"/>
      <feDisplacementMap in="SourceGraphic" in2="sn" scale="16" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`;
  document.body.appendChild(svg);
  const style = document.createElement("style");
  style.id = "ksi-glass-style";
  style.textContent = `#ksi-nav-glass{backdrop-filter:blur(13px) saturate(185%) brightness(1.05) url(#ksi-glass-warp)!important;-webkit-backdrop-filter:blur(13px) saturate(185%) brightness(1.05)!important;}`;
  document.head.appendChild(style);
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
  const wide = width >= WIDE_BREAKPOINT;
  const activeName = state.routes[state.index]?.name;
  const { user } = useAuth();
  const me = { id: user?.id ?? "demo", name: user?.name ?? "Demo User", handle: "you" };

  // The profile tab shows the account's avatar (like Instagram), everything else an icon.
  // Icons stay as outlines (filling some Lucide glyphs — e.g. Film — turns them
  // into unreadable solid shapes); the active tab is shown by the highlighted
  // rounded background behind it, not by filling the glyph.
  const glyph = (name: string, size: number, active: boolean) =>
    name === "profile" ? (
      <Avatar author={me} size={size + 4} ring={active ? "gold" : "none"} />
    ) : (
      <AppIcon name={META[name].icon} size={size} color={tc.foreground} strokeWidth={active ? 2.4 : 2} />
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
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              backgroundColor: "#C2D3F5",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontFamily: "Roslindale_DisplayBold", fontSize: 18, lineHeight: 22, color: "#340716" }}>KS</Text>
          </View>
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

  // Narrow: floating frosted-glass pill.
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
          // No border line — the glass reads from its own refraction + a soft
          // specular edge and a lift shadow instead.
          ...Platform.select({
            web: { boxShadow: "inset 0 1px 0.5px rgba(255,255,255,0.45), inset 0 -1px 1.5px rgba(0,0,0,0.10), 0 10px 34px rgba(0,0,0,0.20)" },
            default: { shadowColor: "#000", shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
          }),
        }}
      >
        <BlurView
          tint={colorScheme === "dark" ? "dark" : "light"}
          intensity={64}
          nativeID="ksi-nav-glass"
          style={[StyleSheet.absoluteFill, { backgroundColor: tc.background + "40" }]}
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
                  backgroundColor: active ? tc.foreground + "1f" : "transparent",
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
