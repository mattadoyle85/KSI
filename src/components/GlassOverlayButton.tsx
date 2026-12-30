/**
 * Frosted-glass treatment for controls that sit ON TOP OF media (images / video).
 *
 * The app's flat overlay controls used to be a solid `rgba(0,0,0,0.x)` disc. Over
 * a photo that reads as a dark blob stuck on the picture. This gives those same
 * controls the app's "liquid glass" language instead: a real backdrop blur
 * (expo-blur on native; a `backdrop-filter` rule on web), a thin dark tint so a
 * white icon stays legible over BOTH bright and dark images, a hairline rim and a
 * top catch-light so it reads as a little pane of frosted glass.
 *
 * Two pieces, so every shape (round icon buttons, pills, rounded-rect cards) can
 * share ONE treatment:
 *   - <GlassOverlayFill /> — drop it in as the FIRST child of any rounded,
 *     `overflow: "hidden"` container (Pressable or View) and remove that
 *     container's solid background. It fills behind the content.
 *   - <GlassOverlayButton /> — a convenience round icon button built on the fill
 *     (the common case: a 36–40px disc with an icon over media).
 *
 * The tint is intentionally dark in BOTH colour schemes: these controls live over
 * media with white chrome (see FullScreenMedia), so a dark frost is what keeps the
 * white icon readable regardless of the app theme.
 */
import type { ReactNode } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";

/**
 * Inject (once) the web backdrop-filter rule for over-media glass controls.
 *
 * Kept separate from the menu/sheet rule (#ksi-glass-pane, Glass.tsx): these
 * controls are small, so they use a lighter blur than a full menu panel, and no
 * brightness lift (we want the frost to stay dark for white-icon contrast). Where
 * backdrop-filter is unsupported the dark tint set in JS is the legible fallback.
 */
export function ensureGlassOverlayDefs() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  if (document.getElementById("ksi-glass-overlay-style")) return;
  const style = document.createElement("style");
  style.id = "ksi-glass-overlay-style";
  style.textContent =
    `#ksi-glass-overlay{backdrop-filter:blur(16px) saturate(140%)!important;-webkit-backdrop-filter:blur(16px) saturate(140%)!important;}`;
  document.head.appendChild(style);
}

/**
 * The frosted fill. Fills its rounded, overflow-hidden parent: a blurred,
 * saturated backdrop, a dark translucent tint for icon legibility, and a crisp
 * top catch-light that sells the "glass", clipped to the parent's shape.
 *
 * `tint` nudges the dark fill's opacity (default 0.34). Raise it over very bright
 * media if a white icon needs more contrast; lower it for clearer glass.
 */
export function GlassOverlayFill({ tint = 0.34, catchLight = true, radius }: { tint?: number; catchLight?: boolean; radius?: number }) {
  ensureGlassOverlayDefs();
  return (
    <>
      <BlurView
        tint="dark"
        intensity={Platform.OS === "web" ? 24 : 32}
        // nativeID → id on web; the injected #ksi-glass-overlay rule applies the
        // backdrop blur. On native the BlurView itself does the blur.
        nativeID="ksi-glass-overlay"
        // Android's BlurView does NOT honour a parent's `overflow:hidden`, so on a
        // round/rounded container the blur bleeds out as a square. Give the blur
        // its OWN borderRadius so it clips to the control's shape on every platform.
        style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(6,8,12,${tint})`, borderRadius: radius }]}
      />
      {/* A crisp specular line along the top edge — clipped to the parent's
          rounded shape, it reads as the lit rim of a curved pane of glass. On a
          small round disc, though, a full-width top line clipped to the circle
          reads as a stray white nub, so round buttons opt out (catchLight=false). */}
      {catchLight ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 1,
            backgroundColor: "rgba(255,255,255,0.4)",
          }}
        />
      ) : null}
    </>
  );
}

/** Hairline glass rim — spread onto any container that gets a <GlassOverlayFill />. */
export const glassOverlayRim = {
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: "rgba(255,255,255,0.3)",
} as const;

/**
 * Lift foreground content above <GlassOverlayFill />. The fill layers are
 * absolutely positioned, so on react-native-web they paint OVER a container's
 * in-flow (static) children — a bare icon would vanish behind the frost. Spread
 * this onto the content wrapper (or pass as `style`) so the content stacks on top
 * on web; it's a harmless no-op on native, where later children already paint
 * above earlier ones.
 */
export const glassOverlayContent = {
  position: "relative",
  zIndex: 1,
} as const;

export type GlassOverlayButtonProps = {
  children?: ReactNode;
  onPress?: () => void;
  /** Diameter of the round control (default 40). */
  size?: number;
  hitSlop?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** Override the dark-fill opacity (see GlassOverlayFill). */
  tint?: number;
};

/**
 * A round, frosted-glass icon button for use over media — the drop-in
 * replacement for the old solid `rgba(0,0,0,0.x)` discs. Pass the icon as
 * children; pass `style` to tweak position/offsets.
 */
export function GlassOverlayButton({
  children,
  onPress,
  size = 40,
  hitSlop = 8,
  disabled,
  style,
  accessibilityLabel,
  tint,
}: GlassOverlayButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={hitSlop}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        },
        glassOverlayRim,
        style,
      ]}
    >
      <GlassOverlayFill tint={tint} catchLight={false} radius={size / 2} />
      <View style={glassOverlayContent}>{children}</View>
    </Pressable>
  );
}
