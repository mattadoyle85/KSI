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
| `danger #d32f2f` | destructive text (Report/Block/Delete) | 4.85:1 ✅ | 3.67:1 ❌ | **fixed** (scheme-aware) |
| mint `#34d399` (`brand.bright`) | links, active tabs, accents | **1.87:1 ❌** | 9.50:1 ✅ | **fixed** (`text-accentText`) |
| gold `#e0b63a` (`gold.DEFAULT`) | money / "raised" amounts | **1.87:1 ❌** | 9.50:1 ✅ | **fixed** (`text-money`) |
| link `#3f7ef5` | "Follow" link (suggestions) | 3.71:1 ❌ | 4.80:1 ✅ | **fixed** (`tc.link`) |
| verified `#3897f0` | verified badge (graphic) | 2.99:1 ❌ | 5.78:1 ✅ | left (decorative, borderline) |

The "Light"/"Dark" columns show the **original** brand-colour ratios that
prompted the fix; the replacements and their passing ratios are under *Fixed*.

## Fixed

All failing **text** colours are now scheme-aware — a darker green/gold/blue on
the light surface (where the bright brand colours fail), the bright brand colour
on dark (where it already passes). The brand hues are kept for **fills, rings,
icons and progress bars**; only *text* changed.

- **Scheme-aware `danger`** (`useThemeColors().danger`): `#d32f2f` light (4.85:1)
  / `#f87171` dark (6.6:1). `PostMenuSheet`'s Report/Block/Delete use `tc.danger`.
- **Accent text** — new `text-accentText` token (CSS var `--accent-text`):
  `#1f7a4d` light (5.18:1) / `#34d399` dark (9.5:1). Replaced the mint
  (`colors.brand.bright`) text usages (links, "Post", "Change photo", org links,
  auth links, activity).
- **Money text** — new `text-money` token (CSS var `--money`): `#866a00` light
  (5.02:1) / `#e0b63a` dark (9.5:1). Replaced `text-gold` on the "raised"/amount
  text (feed, search, campaign, charity, give, dashboard, activity).
- **Link** — `useThemeColors().link`: `#2563eb` light (5.04:1) / `#60a5fa` dark
  (7.18:1). `SuggestionsColumn`'s Follow/Switch links use `tc.link`.

Tokens live in `global.css` (CSS vars), `tailwind.config.js` (`accentText`,
`money`) and `src/theme/useTheme.tsx` (`danger`, `link`). Verified in light and
dark on a web export.

## Not changed (low priority)

- **verified badge `#3897f0`** is a hair under the 3:1 graphical threshold on
  light (2.99:1). It's a small decorative badge; a slightly deeper blue
  (e.g. `#1d7ae0`) would clear it if desired.
