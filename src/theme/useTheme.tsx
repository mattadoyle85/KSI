/**
 * App theming. The visual tokens live in global.css (:root = light, .dark =
 * dark) and tailwind.config.js (bg-background, text-foreground, border-border,
 * bg-card, text-muted). NativeWind flips the .dark class from the active color
 * scheme; this provider lets the user pick Light / Dark / System and persists it.
 *
 * - useThemeMode(): the chosen mode + setter (for the Profile control).
 * - useThemeColors(): resolved hex values for places that need a plain color
 *   string instead of a className (icon `color` props, inline styles).
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import { useColorScheme } from "nativewind";
import { storage } from "@/lib/storage";

export type ThemeMode = "light" | "dark" | "system";
const KEY = "theme.mode";

type ThemeCtx = { mode: ThemeMode; setMode: (m: ThemeMode) => void };
const ThemeContext = createContext<ThemeCtx | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { colorScheme, setColorScheme } = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(() => (storage.getString(KEY) as ThemeMode) ?? "system");

  // Apply on mount and whenever the chosen mode changes.
  useEffect(() => {
    setColorScheme(mode);
  }, [mode, setColorScheme]);

  // On static web, NativeWind resolves `colorScheme` (and our JS theme colours
  // follow it) but does NOT toggle the `.dark` class that our CSS variables
  // key off — so surfaces stay light while icons/nav turn dark. Keep the class
  // (and the native form-control scheme) in sync with the resolved scheme here.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.toggle("dark", colorScheme === "dark");
    root.style.colorScheme = colorScheme === "dark" ? "dark" : "light";
  }, [colorScheme]);

  const setMode = (m: ThemeMode) => {
    storage.set(KEY, m);
    setModeState(m);
  };

  return <ThemeContext.Provider value={{ mode, setMode }}>{children}</ThemeContext.Provider>;
}

export function useThemeMode(): ThemeCtx {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useThemeMode must be used within <ThemeProvider>");
  return ctx;
}

// Plain color values mirroring global.css, for icon props / inline styles.
export type ThemeColors = { background: string; foreground: string; muted: string; border: string; card: string };

const LIGHT: ThemeColors = { background: "#fcfcfc", foreground: "#0a0a0a", muted: "#6b6b6b", border: "#ececec", card: "#f4f4f4" };
const DARK: ThemeColors = { background: "#151515", foreground: "#f2f2f2", muted: "#8f8f8f", border: "#262626", card: "#1c1c1c" };

/** Resolved theme colors for the active scheme (re-renders on scheme change). */
export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme();
  return colorScheme === "dark" ? DARK : LIGHT;
}
