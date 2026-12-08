/** @type {import('tailwindcss').Config} */
const c = (v) => `hsl(var(${v}) / <alpha-value>)`;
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
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: { xl: "0.9rem", "2xl": "1.1rem" },
    },
  },
  plugins: [],
};
