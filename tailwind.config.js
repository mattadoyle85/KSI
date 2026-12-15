/** @type {import('tailwindcss').Config} */
// ─────────────────────────────────────────────────────────────────────────────
// BRAND THEME — single source of truth for colors.
// Recovered from the KSI 2.0.0 bundle; rebrand the whole app by editing here
// (and src/theme/colors.ts, which mirrors these for use in plain TS/JS).
// ─────────────────────────────────────────────────────────────────────────────
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Semantic, scheme-aware tokens (values in global.css :root / .dark).
        // bg-background, text-foreground, border-border, bg-card, text-muted,
        // and foreground/N overlays flip automatically between light and dark.
        background: "rgb(var(--background) / <alpha-value>)",
        foreground: "rgb(var(--foreground) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        border: "rgb(var(--border) / <alpha-value>)",
        card: "rgb(var(--card) / <alpha-value>)",
        // Primary accent — Instagram blue (replaces the old brand green).
        brand: {
          DEFAULT: "#0095f6",
          bright: "#0095f6", // active tabs, links
          dark: "#0078d4",
          deep: "#0a0a0a", // near-black surface (was dark green)
          50: "#e7f3ff",
          100: "#20262e", // subtle card border on dark
          500: "#0095f6",
          600: "#0078d4",
          900: "#0a0a0a",
        },
        // Gold accent (from the KS crown logo) — giving CTAs
        gold: {
          DEFAULT: "#e0b63a",
          light: "#e5c77a",
          soft: "#f2cf6f",
        },
        // Indigo secondary accent
        accent: { DEFAULT: "#3f4fa8" },
        // Neutrals / surfaces
        canvas: { light: "#fafbf7", dark: "#0a0a0a" },
        // Text colors (mirror src/theme/colors.ts). Enables text-text-muted etc.
        text: { light: "#0a0a0a", dark: "#fafbf7", muted: "#6b7280" },
        danger: "#d32f2f",
        // Instagram-style verified badge blue (mirrors src/theme/colors.ts).
        verified: "#3897f0",
      },
      fontFamily: {
        // Wired up in src/theme/fonts.ts via @expo-google-fonts
        sans: ["Figtree_400Regular"],
        medium: ["Figtree_500Medium"],
        semibold: ["Figtree_600SemiBold"],
        bold: ["Figtree_700Bold"],
        display: ["YoungSerif_400Regular"],
        mono: ["JetBrainsMono_500Medium"],
      },
    },
  },
  plugins: [],
};
