/**
 * Brand palette (plain TS mirror of tailwind.config.js).
 * Use these when you need a color value in code (charts, native APIs, etc).
 * Recovered from the KSI 2.0.0 bundle. Rebrand here + in tailwind.config.js.
 */
export const colors = {
  brand: {
    DEFAULT: "#1f7a4d",
    bright: "#34d399", // vivid mint — active tabs, links
    dark: "#1d5c3c",
    deep: "#0a1410",
    50: "#e8f0e7",
    100: "#1f352a", // subtle card border on dark
  },
  gold: { DEFAULT: "#e0b63a", light: "#e5c77a", soft: "#f2cf6f" },
  // Warm "Retro"-style neutrals — a warm near-black ground, cream ink, and a
  // paper-cream used for primary pills on the dark ground.
  warm: {
    bg: "#141210", // warm near-black page ground (Retro ≈ #141312/#160C0B)
    surface: "#201C15", // slightly lifted warm surface (inputs, cards)
    cream: "#F3EFE8", // primary ink / paper pill fill (Retro ≈ #FAFBFA/#E8E5E1)
    muted: "#A69E92", // secondary text — warm taupe-gray (Retro ≈ #ADA7A0)
    line: "#463A2B", // hairline borders — warm sepia on the dark ground
    sepia: "#2C1F13", // deep warm brown surface accent (Retro ≈ #2C1F13)
  },
  accent: "#3f4fa8",
  canvas: { light: "#fafbf7", dark: "#0f1a14" },
  text: { light: "#0f1a14", dark: "#fafbf7", muted: "#6b7280" },
  danger: "#d32f2f",
  // Instagram-style verified badge blue — a single source so the badge is
  // identical on posts and profiles (was duplicated per-screen).
  verified: "#3897f0",
  // Unseen-story ring gradient. Instagram uses a warm multi-stop ring; we keep
  // KSI's identity by running it through the brand gold → green → mint instead
  // of IG's pink/orange, so stories read as "ours" while adopting the ring.
  story: ["#f2cf6f", "#e0b63a", "#1f7a4d", "#34d399"],
  white: "#ffffff",
} as const;

export type AppColors = typeof colors;
