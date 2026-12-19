/**
 * Brand palette (plain TS mirror of tailwind.config.js).
 * Use these when you need a color value in code (charts, native APIs, etc).
 * Recovered from the KSI 2.0.0 bundle. Rebrand here + in tailwind.config.js.
 */
export const colors = {
  brand: {
    DEFAULT: "#EC4A23",
    bright: "#F2623C", // vivid orange — active tabs, links
    dark: "#C23A17",
    deep: "#1A0A08",
    50: "#FBE7E0",
    100: "#3A1A12", // subtle card border on dark
  },
  gold: { DEFAULT: "#e0b63a", light: "#e5c77a", soft: "#f2cf6f" },
  // "elio"-inspired palette: a black ground, a vivid orange pop, and a baby-blue
  // accent laid over the orange, with limestone (warm white) ink. (Keyed under
  // `warm` for historical reasons; the auth screens read these tokens.)
  warm: {
    bg: "#0A0A0B", // near-black page ground
    surface: "#161318", // slightly lifted surface (inputs, cards)
    cream: "#FAF5F2", // limestone — primary ink / light pill fill
    muted: "#9A96A0", // secondary text on black
    line: "#2A2730", // hairline borders on the black ground
    orange: "#EC4A23", // vivid red-orange — primary CTA / glow
    blue: "#C8DAFF", // baby blue — accent laid over the orange
    aubergine: "#340716", // deep maroon/oxblood — login & register ground
    periwinkle: "#C2D3F5", // soft periwinkle — logo + tagline on the gradient
    ink: "#1A0A08", // near-black ink for labels on the bright fills
  },
  accent: "#4F6FD0",
  canvas: { light: "#FAF5F2", dark: "#0A0A0B" },
  text: { light: "#1A0A08", dark: "#FAF5F2", muted: "#9A96A0" },
  danger: "#d32f2f",
  // Instagram-style verified badge blue — a single source so the badge is
  // identical on posts and profiles (was duplicated per-screen).
  verified: "#3897f0",
  // Unseen-story ring gradient. Instagram uses a warm multi-stop ring; we keep
  // KSI's identity by running it through the brand gold → green → mint instead
  // of IG's pink/orange, so stories read as "ours" while adopting the ring.
  story: ["#f2cf6f", "#e0b63a", "#EC4A23", "#C8DAFF"],
  white: "#ffffff",
} as const;

export type AppColors = typeof colors;
