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
import { colors } from "@/theme/colors";

export const WIDE_BREAKPOINT = 1000;
// Icon-only rail (Instagram-web style): narrow, labels appear on hover.
export const RAIL_WIDTH = 76;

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

  // Instagram-style active state: the current tab's icon is filled + full
  // contrast; inactive tabs are outlined and dimmed (muted), so the page you're
  // on is obvious even with labels hidden. `create` is an action (opens a sheet)
  // so it always reads at full contrast. Only glyphs that fill cleanly are
  // filled (home, clips); search fills badly, so it relies on colour + weight.
  const FILLABLE = new Set(["home", "clips"]);
  const glyph = (name: string, size: number, active: boolean) =>
    name === "profile" ? (
      <Avatar author={me} size={size + 4} ring={active ? "gold" : "none"} />
    ) : (
      <AppIcon
        name={META[name].icon}
        size={size}
        color={active || name === "create" ? tc.foreground : tc.muted}
        strokeWidth={active ? 2.5 : 2}
        filled={active && FILLABLE.has(name)}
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
          paddingTop: insets.top + 16,
          alignItems: "center",
        }}
      >
        {/* Brand mark at the top (icon-only rail — label-free, like Instagram). */}
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            backgroundColor: colors.gold.DEFAULT,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 22,
          }}
        >
          <Text style={{ fontFamily: "YoungSerif_400Regular", fontSize: 18, color: "#0a0a0a" }}>KS</Text>
        </View>
        {ORDER.map((name) => {
          const active = name === activeName;
          return (
            <Pressable key={name} onPress={() => go(name)} style={{ marginBottom: 6 }}>
              {({ hovered }: any) => (
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 16,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: hovered ? tc.foreground + "14" : "transparent",
                    }}
                  >
                    {glyph(name, 26, active)}
                  </View>
                  {/* Label slides out on hover (tooltip), then disappears. */}
                  {hovered ? (
                    <View
                      pointerEvents="none"
                      style={{
                        position: "absolute",
                        left: 58,
                        backgroundColor: tc.foreground,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        zIndex: 50,
                        ...Platform.select({
                          web: { whiteSpace: "nowrap", boxShadow: "0 4px 14px rgba(0,0,0,0.25)" } as any,
                          default: {},
                        }),
                      }}
                    >
                      <Text style={{ color: tc.background, fontSize: 13, fontWeight: "600" }}>{META[name].label}</Text>
                    </View>
                  ) : null}
                </View>
              )}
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
            <Pressable key={name} onPress={() => go(name)} hitSlop={4} style={{ width: 52, alignItems: "center", justifyContent: "center" }}>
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
