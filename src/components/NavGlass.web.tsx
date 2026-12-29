/**
 * Glass surface for the floating nav pill — WEB.
 *
 * A TRUE liquid-glass lens via the MIT-licensed `@samasante/liquid-glass`. In
 * MATERIAL mode (`<Glass>` with no geometry) the library rasterizes a rounded-rect
 * signed-distance-field displacement map ONCE and drives an SVG `feDisplacementMap`
 * as a `backdrop-filter`, so the bar REFRACTS the live scrolling feed behind it:
 *   • Chrome / Edge — genuinely bends the live feed through the pill
 *     (`backdrop-filter: url()`), with chromatic dispersion at the rim.
 *   • Safari / Firefox — WebKit ignores `url()` in `backdrop-filter`, so it
 *     degrades to frost + saturate + our tint + the library's bright rim/sheen;
 *     it still reads as a pane of glass (just no live bending).
 *
 * Why this is smooth over an always-scrolling feed (where the earlier WebGL
 * DOM-snapshot lens froze): the displacement map is generated once on mount/resize,
 * NOT per frame, and `backdrop-filter` is GPU-composited, so there is zero
 * per-frame JavaScript — verified: a 3s live scroll did 0 map regens and 0
 * main-thread long tasks. Why it refracts where the earlier CSS feImage-gradient
 * lens (#145) rendered flat: this is a real SDF lens map, not a linear gradient.
 *
 * This module is only bundled on web (Metro resolves `.web.tsx` on web and
 * `NavGlass.tsx` on native), so react-dom never enters the native bundle.
 */
import { Glass } from "@samasante/liquid-glass";

export function NavGlass({ dark }: { dark: boolean }) {
  // A faint elio tint over the refracted feed — the glass's colour, and the
  // legibility floor where `backdrop-filter` is unavailable. The lens itself (not
  // a heavy blur) is what makes it read as glass, so the tint stays light.
  // (Tokens: colors.warm.bg #0A0A0B / colors.warm.cream #FAF5F2.)
  const tint = dark ? "rgba(10,10,11,0.22)" : "rgba(250,245,242,0.30)";
  // Match the pill geometry: 60px tall, 30px corner radius.
  return (
    <Glass
      radius={30}
      optics={{
        strength: 0.4, // refraction amount — enough to clearly bend the feed
        depth: 0.5, // how far the bend reaches in from the rim
        curvature: 0.45, // gentle "liquid" dome in the middle
        dispersion: 0.5, // chromatic split at the edges
        bend: 0.38, // the liquid lip / rim meniscus
        bendWidth: 0.16,
        frost: 2, // slight frost so icons stay legible over busy feed frames
        saturate: 1.5, // vivid, clear glass (not milky)
        specular: 1.15, // overall highlight gain
        sheen: 0.6, // directional edge highlight
        brightness: dark ? 0 : 0.04, // a whisper-light veil in light mode
      }}
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 30,
        background: tint,
      }}
    />
  );
}
