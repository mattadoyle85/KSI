/**
 * Brand palette (plain TS mirror of tailwind.config.js).
 * Use these when you need a color value in code (charts, native APIs, etc).
 * Recovered from the KSI 2.0.0 bundle. Rebrand here + in tailwind.config.js.
 */
export const colors = {
  // Primary accent — Instagram blue (replaces the old brand green).
  brand: {
    DEFAULT: "#0095f6",
    bright: "#0095f6", // active tabs, links
    dark: "#0078d4",
    deep: "#0a0a0a", // near-black surface (was dark green)
    50: "#e7f3ff",
    100: "#20262e", // subtle card border on dark
  },
  gold: { DEFAULT: "#e0b63a", light: "#e5c77a", soft: "#f2cf6f" },
  accent: "#3f4fa8",
  canvas: { light: "#fafbf7", dark: "#0a0a0a" },
  text: { light: "#0a0a0a", dark: "#fafbf7", muted: "#6b7280" },
  danger: "#d32f2f",
  // Instagram-style verified badge blue — a single source so the badge is
  // identical on posts and profiles (was duplicated per-screen).
  verified: "#3897f0",
  // Unseen-story ring — Instagram's warm multi-stop gradient (no green).
  story: ["#feda75", "#fa7e1e", "#d62976", "#962fbf", "#4f5bd5"],
  white: "#ffffff",
} as const;

export type AppColors = typeof colors;
