# Contrast audit

WCAG 2.1 contrast ratios for the app's text colours against the surfaces they sit
on, computed from the theme tokens (`global.css`, `src/theme/colors.ts`). AA
requires **4.5:1** for normal text and **3:1** for large text (≥24px, or ≥18.66px
bold) and for non-text/graphical elements.

Surfaces: light `background #fcfcfc` / `card #f4f4f4`; dark `background #151515` /
`card #1c1c1c`.

## Results

| Text colour | Used for | Light | Dark | Verdict |
|---|---|---|---|---|
| `foreground` | body text | 19.3:1 | 15.8:1 | ✅ |
| `muted` | secondary text | 5.19:1 (4.85 on card) | 5.65:1 | ✅ |
| `danger #d32f2f` | destructive text (Report/Block/Delete) | 4.85:1 ✅ | 3.67:1 ❌ | fixed → see below |
| mint `#34d399` (`brand.bright`) | links, active tabs, accents | **1.87:1 ❌** | 9.50:1 ✅ | light fails badly |
| gold `#e0b63a` (`gold.DEFAULT`) | money / "raised" amounts | **1.87:1 ❌** | 9.50:1 ✅ | light fails (even as large text) |
| link `#3f7ef5` | "Follow" link (suggestions) | 3.71:1 ❌ | 4.80:1 ✅ | light fails normal text |
| verified `#3897f0` | verified badge (graphic) | 2.99:1 ❌ | 5.78:1 ✅ | light just under 3:1 for graphics |

## Fixed in this change

- **Scheme-aware `danger`.** `useThemeColors()` now returns `danger`: `#d32f2f`
  on light (4.85:1) and `#f87171` on dark (6.6:1). Destructive rows in
  `PostMenuSheet` use `tc.danger`, so Report/Block/Delete are legible in dark.

## Recommended, deferred (change KSI's brand look — needs sign-off)

These are the real remaining failures, but the colours are KSI's brand identity,
so fixing them changes the app's appearance and is a design decision, not a
silent swap:

- **mint as text/link on light → use the darker brand green `#1f7a4d`** (5.18:1).
  Keeps the KSI-green hue, just darker where it's *text* on a light surface. Mint
  stays fine for fills (buttons, rings, dark mode). Cleanest via a scheme-aware
  "accent text" token: light `#1f7a4d`, dark `#34d399`. Touches the ~15 call
  sites that use `text-brand-bright` / `color: colors.brand.bright` for text.
- **gold as text on light → use a darker gold for text** (e.g. ~`#9a7b1f`, ≥4.5:1),
  keeping `#e0b63a` for fills, progress bars and dark mode. Mostly the "raised"
  money amounts on feed/search/campaign/dashboard.
- **link `#3f7ef5` → darken to `#2563eb` on light** (5.04:1), or make it
  scheme-aware (`#2563eb` light / `#60a5fa` dark).
- **verified badge** is a hair under the 3:1 graphical threshold on light; a
  slightly deeper blue (e.g. `#1d7ae0`) clears it. Low priority (decorative).

Happy to do these as a focused follow-up once you're OK with the darker
green/gold for text.
