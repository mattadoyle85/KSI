/**
 * "Swoop" page transition for the gold Give button. Tapping Give grows a gold
 * circle out from the tap point until it covers the screen, navigates to the
 * Give page underneath, then clears the gold away to reveal it — so the Give
 * button appears to expand into the page. A Reanimated overlay rendered above
 * the navigator (so it works the same on web and native, unlike a shared-element
 * route transition). Use the useGiveSwoop() hook from any Give button.
 */
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { colors } from "@/theme/colors";

const GOLD = colors.gold.DEFAULT;
const SEED = 56; // start diameter of the swoop circle
const EXPAND_MS = 420;
const CLEAR_DELAY_MS = 460; // start clearing just after we've navigated
const CLEAR_MS = 340;

type GiveSwoop = (href: string, x: number, y: number) => void;
const GiveCtx = createContext<GiveSwoop | undefined>(undefined);

export function GiveTransitionProvider({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  // Scale the seed circle until it covers the screen from any tap point (worst
  // case: a corner, so it must reach the opposite corner — the full diagonal).
  const maxScale = (Math.hypot(width, height) * 2.2) / SEED;

  const progress = useSharedValue(0); // 0 → 1 expand
  const clear = useSharedValue(0); // 0 opaque → 1 faded
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const finish = useCallback(() => setActive(false), []);
  const navigate = useCallback((href: string) => router.push(href as never), []);

  const swoop = useCallback<GiveSwoop>(
    (href, x, y) => {
      setOrigin({ x, y });
      setActive(true);
      progress.value = 0;
      clear.value = 0;
      progress.value = withTiming(1, { duration: EXPAND_MS, easing: Easing.out(Easing.cubic) }, (fin) => {
        "worklet";
        if (fin) runOnJS(navigate)(href);
      });
      clear.value = withDelay(
        CLEAR_DELAY_MS,
        withTiming(1, { duration: CLEAR_MS, easing: Easing.in(Easing.quad) }, (fin) => {
          "worklet";
          if (fin) runOnJS(finish)();
        }),
      );
    },
    [navigate, finish],
  );

  const circleStyle = useAnimatedStyle(() => ({
    opacity: 1 - clear.value,
    transform: [{ scale: Math.max(0.01, progress.value * maxScale) }],
  }));

  return (
    <GiveCtx.Provider value={swoop}>
      {children}
      {active ? (
        <Animated.View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Animated.View
            style={[
              {
                position: "absolute",
                left: origin.x - SEED / 2,
                top: origin.y - SEED / 2,
                width: SEED,
                height: SEED,
                borderRadius: SEED / 2,
                backgroundColor: GOLD,
              },
              circleStyle,
            ]}
          />
        </Animated.View>
      ) : null}
    </GiveCtx.Provider>
  );
}

/** Returns swoop(href, x, y). Pass the tap's pageX/pageY as the swoop origin. */
export function useGiveSwoop(): GiveSwoop {
  const ctx = useContext(GiveCtx);
  if (!ctx) throw new Error("useGiveSwoop must be used within <GiveTransitionProvider>");
  return ctx;
}
