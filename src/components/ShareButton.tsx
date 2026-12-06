/**
 * Animated share button — a native port of beui.dev's "Share Button" micro-
 * interaction (which is web / Framer-Motion). Tapping the share icon morphs it
 * into a close mark and springs a small fan of share targets out on an arc,
 * one after another; choosing one runs its action, flips that bubble to a
 * check with a short "Copied"-style confirmation, then the fan folds back.
 *
 * The button shares nothing by itself beyond the three built-in targets:
 * copy link (clipboard), email (mailto), and the OS / web share sheet. Pass a
 * `link` (and optional `title`); `onShared` fires once a target settles.
 * Reduce-motion keeps the fan but drops the spring, stagger and icon spins.
 */
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, Share, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

// The fan: targets sit on an arc above the button, upper-left to upper-right.
const RADIUS = 62;
const ARC_FROM = 158;
const ARC_TO = 22;
const STAGGER = 45; // ms each bubble waits behind the one before it
const SPRING = { damping: 13, stiffness: 240, mass: 0.7 } as const;
const EASE_OUT = Easing.out(Easing.cubic);
const DONE_MS = 1000;

/** Where target `i` of `n` sits on the arc, measured from the button's centre. */
function spot(i: number, n: number) {
  const angle = n === 1 ? 90 : ARC_FROM - ((ARC_FROM - ARC_TO) * i) / (n - 1);
  const rad = (angle * Math.PI) / 180;
  return { x: Math.cos(rad) * RADIUS, y: -Math.sin(rad) * RADIUS };
}

type Target = { id: string; label: string; doneLabel: string; icon: IconName };

const TARGETS: Target[] = [
  { id: "copy", label: "Copy link", doneLabel: "Copied", icon: "link" },
  { id: "system", label: "Send to…", doneLabel: "Shared", icon: "send" },
  { id: "email", label: "Email", doneLabel: "Emailed", icon: "mail" },
];

function Bubble({
  x,
  y,
  index,
  count,
  open,
  done,
  target,
  tc,
  reduce,
  onPress,
}: {
  x: number;
  y: number;
  index: number;
  count: number;
  open: boolean;
  done: boolean;
  target: Target;
  tc: { background: string; foreground: string; border: string };
  reduce: boolean;
  onPress: () => void;
}) {
  const p = useSharedValue(0);

  useEffect(() => {
    if (reduce) {
      p.value = open ? 1 : 0;
      return;
    }
    if (open) p.value = withDelay(index * STAGGER, withSpring(1, SPRING));
    else p.value = withDelay((count - 1 - index) * STAGGER * 0.5, withTiming(0, { duration: 160, easing: EASE_OUT }));
  }, [open, index, count, reduce]);

  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateX: x * p.value }, { translateY: y * p.value }, { scale: 0.3 + 0.7 * p.value }],
  }));

  return (
    <Animated.View
      pointerEvents={open ? "auto" : "none"}
      style={[{ position: "absolute", top: "50%", left: "50%", marginTop: -20, marginLeft: -20 }, style]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={done ? target.doneLabel : target.label}
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 1,
          borderColor: done ? colors.brand.bright : tc.border,
          backgroundColor: done ? colors.brand.bright : tc.background,
        }}
      >
        <AppIcon name={done ? "check" : target.icon} size={18} color={done ? "#fff" : tc.foreground} />
      </Pressable>
    </Animated.View>
  );
}

export function ShareButton({
  link,
  title,
  onShared,
  size = 24,
  color,
  label = false,
}: {
  /** The URL to share. Build it with Linking.createURL so it resolves on web and native. */
  link: string;
  /** Optional subject / message title. */
  title?: string;
  /** Fires once any target settles (e.g. to bump a share count). */
  onShared?: () => void;
  size?: number;
  /** Override the trigger colour (e.g. white over video). Defaults to the theme foreground. */
  color?: string;
  /** Show a "Share" caption under the trigger (rail / over-video style). */
  label?: boolean;
}) {
  const tc = useThemeColors();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const o = useSharedValue(0);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    o.value = reduce ? (open ? 1 : 0) : withTiming(open ? 1 : 0, { duration: 200, easing: EASE_OUT });
  }, [open, reduce]);

  const tint = color ?? tc.foreground;

  const shareStyle = useAnimatedStyle(() => ({
    opacity: 1 - o.value,
    transform: [{ rotate: `${o.value * 90}deg` }, { scale: 1 - 0.35 * o.value }],
  }));
  const closeStyle = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [{ rotate: `${(o.value - 1) * 90}deg` }, { scale: 0.65 + 0.35 * o.value }],
  }));
  const doneStyle = useAnimatedStyle(() => ({ opacity: done ? 1 : 0, transform: [{ translateY: done ? 0 : 6 }] }));

  const close = () => {
    clearTimeout(timer.current);
    setOpen(false);
    setDone(null);
  };

  const run = async (t: Target) => {
    try {
      if (t.id === "copy") {
        await Clipboard.setStringAsync(link);
      } else if (t.id === "email") {
        await Linking.openURL(`mailto:?subject=${encodeURIComponent(title ?? "Kingdom Seed")}&body=${encodeURIComponent(link)}`);
      } else if (Platform.OS === "web") {
        const nav = globalThis.navigator as Navigator & { share?: (d: unknown) => Promise<void> };
        if (nav?.share) await nav.share({ title, text: title, url: link });
        else await Clipboard.setStringAsync(link); // no Web Share API → fall back to copy
      } else {
        await Share.share(title ? { message: `${title}\n${link}` } : { message: link });
      }
    } catch {
      return; // cancelled / blocked — leave the fan open
    }
    onShared?.();
    setDone(t.id);
    timer.current = setTimeout(close, DONE_MS);
  };

  const count = TARGETS.length;

  return (
    <View style={{ alignItems: "center", gap: label ? 4 : 0 }}>
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {/* Fan of targets, on an arc above the trigger. */}
      {open || done
        ? TARGETS.map((t, i) => {
            const { x, y } = spot(i, count);
            return (
              <Bubble
                key={t.id}
                x={x}
                y={y}
                index={i}
                count={count}
                open={open}
                done={done === t.id}
                target={t}
                tc={tc}
                reduce={reduce}
                onPress={() => void run(t)}
              />
            );
          })
        : null}

      {/* "Copied" / "Shared" confirmation, just above the trigger. */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            bottom: size + RADIUS + 10,
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 3,
            backgroundColor: tc.foreground,
          },
          doneStyle,
        ]}
      >
        <Text style={{ color: tc.background, fontSize: 11, fontWeight: "600" }} numberOfLines={1}>
          {done ? TARGETS.find((t) => t.id === done)?.doneLabel : ""}
        </Text>
      </Animated.View>

      {/* Trigger: share icon that morphs to a close mark. */}
      <Pressable
        hitSlop={8}
        onPress={() => (open ? close() : setOpen(true))}
        accessibilityRole="button"
        accessibilityLabel={open ? "Close share menu" : "Share"}
        accessibilityState={{ expanded: open }}
        style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
      >
        <Animated.View style={[{ position: "absolute" }, shareStyle]}>
          <AppIcon name="share" size={size} color={tint} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute" }, closeStyle]}>
          <AppIcon name="close" size={size} color={tint} />
        </Animated.View>
      </Pressable>
      </View>
      {label ? <Text style={{ color: tint, fontSize: 11, fontWeight: "500" }}>Share</Text> : null}
    </View>
  );
}
