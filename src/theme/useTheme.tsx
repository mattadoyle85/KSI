/**
 * App theming. The visual tokens live in global.css (:root = light, .dark =
 * dark) and tailwind.config.js (bg-background, text-foreground, border-border,
 * bg-card, text-muted). The user picks Light / Dark / System and we persist it.
 *
 * We resolve the active light/dark scheme ourselves rather than handing
 * NativeWind "system": on the static web build NativeWind's own "system"
 * resolution doesn't reliably follow prefers-color-scheme, which desynced the
 * CSS `.dark` class from the JS colours (white icons on a light nav). Instead
 * we compute the concrete scheme (saved mode, else the OS), push THAT to
 * NativeWind so its className styles match, toggle the CSS `.dark` class to it
 * on web, and serve the same value to useThemeColors — one source of truth.
 * The pre-paint script in the exported HTML (scripts/inject-theme-head.mjs)
 * resolves identically, so the first paint already matches.
 *
 * - useThemeMode(): the chosen mode + setter (for the Profile control).
 * - useThemeColors(): resolved hex values for places that need a plain color
 *   string instead of a className (icon `color` props, inline styles).
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Appearance, Platform } from "react-native";
import { useColorScheme } from "nativewind";
import { storage } from "@/lib/storage";

export type ThemeMode = "light" | "dark" | "system";
export type Scheme = "light" | "dark";
const KEY = "theme.mode";

/** The OS scheme — matchMedia on web, Appearance elsewhere; defaults to light. */
function systemScheme(): Scheme {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return "light";
  }
  return Appearance.getColorScheme() === "dark" ? "dark" : "light";
}

type ThemeCtx = { mode: ThemeMode; setMode: (m: ThemeMode) => void; scheme: Scheme };
const ThemeContext = createContext<ThemeCtx | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { setColorScheme } = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(() => (storage.getString(KEY) as ThemeMode) ?? "system");
  const [sysScheme, setSysScheme] = useState<Scheme>(systemScheme);

  // Follow the OS while in "system" mode (and keep a current value otherwise).
  useEffect(() => {
    const sub = Appearance.addChangeListener(() => setSysScheme(systemScheme()));
    return () => sub.remove();
  }, []);

  const scheme: Scheme = mode === "system" ? sysScheme : mode;

  // One source of truth: hand NativeWind the concrete scheme (never "system",
  // which it resolves unreliably on web), and mirror it to the CSS `.dark`
  // class + the native form-control colour-scheme on web.
  useEffect(() => {
    setColorScheme(scheme);
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", scheme === "dark");
      document.documentElement.style.colorScheme = scheme;
    }
  }, [scheme, setColorScheme]);

  const setMode = (m: ThemeMode) => {
    storage.set(KEY, m);
    setModeState(m);
  };

  return <ThemeContext.Provider value={{ mode, setMode, scheme }}>{children}</ThemeContext.Provider>;
}

export function useThemeMode(): ThemeCtx {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useThemeMode must be used within <ThemeProvider>");
  return ctx;
}

// Plain color values mirroring global.css, for icon props / inline styles.
// `danger` is scheme-aware on purpose: the fixed brand red (#d32f2f) only meets
// WCAG AA as text on the light surface (4.85:1); on the dark surface it drops to
// 3.67:1, so dark mode uses a lighter red (#f87171, 6.6:1) for destructive text.
// `link` is scheme-aware too: the follow/link blue only meets AA on one surface
// per value (dark #3f7ef5 passes dark, fails light), so light uses a deeper blue.
export type ThemeColors = { background: string; foreground: string; muted: string; border: string; card: string; danger: string; link: string };

const LIGHT: ThemeColors = { background: "#fcfcfc", foreground: "#0a0a0a", muted: "#6b6b6b", border: "#ececec", card: "#f4f4f4", danger: "#d32f2f", link: "#2563eb" };
const DARK: ThemeColors = { background: "#151515", foreground: "#f2f2f2", muted: "#8f8f8f", border: "#262626", card: "#1c1c1c", danger: "#f87171", link: "#60a5fa" };

/** Resolved theme colors for the active scheme (re-renders on scheme change). */
export function useThemeColors(): ThemeColors {
  const ctx = useContext(ThemeContext);
  return (ctx?.scheme ?? "light") === "dark" ? DARK : LIGHT;
}
