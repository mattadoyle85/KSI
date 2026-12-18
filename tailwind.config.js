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
        // Scheme-aware ACCESSIBLE text colours (see docs/accessibility/contrast-audit.md).
        // The brand mint/gold fail WCAG AA as text on the light surface, so text uses a
        // darker green/gold on light and the bright brand colour on dark. Use text-accentText
        // / text-money for text; keep brand/gold for fills, rings, icons and progress bars.
        accentText: "rgb(var(--accent-text) / <alpha-value>)",
        money: "rgb(var(--money) / <alpha-value>)",
        // Primary brand green (from live/notification theme)
        brand: {
          DEFAULT: "#1f7a4d",
          bright: "#34d399", // vivid mint — active tabs, links
          dark: "#1d5c3c",
          deep: "#0a1410",
          50: "#e8f0e7",
          100: "#1f352a", // subtle card border on dark
          500: "#1f7a4d",
          600: "#1d5c3c",
          900: "#0a1410",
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
        canvas: { light: "#fafbf7", dark: "#0f1a14" },
        // Text colors (mirror src/theme/colors.ts). Enables text-text-muted etc.
        text: { light: "#0f1a14", dark: "#fafbf7", muted: "#6b7280" },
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
        // Roslindale optical sizes (loaded in src/theme/fonts.ts)
        display: ["Roslindale_DisplaySemiBold"], // headlines
        displayBold: ["Roslindale_DisplayBold"],
        displayBlack: ["Roslindale_DisplayBlack"],
        deck: ["Roslindale_DeckMedium"], // subheads / intro
        deckItalic: ["Roslindale_DeckMediumItalic"],
        serif: ["Roslindale_TextRegular"], // body serif
        serifItalic: ["Roslindale_TextItalic"],
        displayItalic: ["Roslindale_DeckMediumItalic"],
        mono: ["JetBrainsMono_500Medium"],
      },
    },
  },
  plugins: [],
};
