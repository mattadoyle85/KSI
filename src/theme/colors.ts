/**
 * Brand palette (plain TS mirror of tailwind.config.js).
 * Use these when you need a color value in code (charts, native APIs, etc).
 * Recovered from the KSI 2.0.0 bundle. Rebrand here + in tailwind.config.js.
 */
export const colors = {
  brand: {
    DEFAULT: "#1f7a4d",
    dark: "#1d5c3c",
    deep: "#0f1a14",
    50: "#e8f0e7",
    100: "#dce5cf",
  },
  gold: { DEFAULT: "#c9a227", light: "#e5c77a", soft: "#f2cf6f" },
  accent: "#3f4fa8",
  canvas: { light: "#fafbf7", dark: "#0f1a14" },
  text: { light: "#0f1a14", dark: "#fafbf7", muted: "#6b7280" },
  danger: "#d32f2f",
  white: "#ffffff",
} as const;

export type AppColors = typeof colors;
