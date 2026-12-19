/** @type {import('tailwindcss').Config} */
const c = (v) => `rgb(var(${v}) / <alpha-value>)`;
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: c("--background"),
        foreground: c("--foreground"),
        card: c("--card"),
        muted: c("--muted"),
        "muted-foreground": c("--muted-foreground"),
        border: c("--border"),
        input: c("--input"),
        ring: c("--ring"),
        primary: c("--primary"),
        "primary-foreground": c("--primary-foreground"),
        destructive: c("--destructive"),
        "destructive-foreground": c("--destructive-foreground"),
        success: c("--success"),
        "success-foreground": c("--success-foreground"),
        accent: c("--accent"),
        gold: c("--gold"),
      },
      fontFamily: {
        // Roslindale display kit (matches the app). `display` for headings,
        // `deck` for subheads, `serif` for body serif. Faces are @font-face'd
        // in index.css and served from /public/fonts.
        display: ['"Roslindale Display"', "ui-serif", "Georgia", "serif"],
        deck: ['"Roslindale Deck"', "ui-serif", "Georgia", "serif"],
        serif: ['"Roslindale Text"', "ui-serif", "Georgia", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: { xl: "0.9rem", "2xl": "1.1rem" },
    },
  },
  plugins: [],
};
