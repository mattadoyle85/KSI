/**
 * Create sheet — the bottom sheet that slides up from the + in the nav, the way
 * Instagram's does. A dim backdrop fades in, the sheet springs up from the
 * bottom with a grab handle, and the create options sit in a list; tap one to
 * go there, tap the backdrop or drag the handle down to dismiss. Honours
 * reduce-motion.
 */
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { GlassFill } from "@/components/Glass";
import type { IconName } from "@/components/icons";
import { useThemeColors } from "@/theme/useTheme";

const OPTIONS: { key: string; label: string; icon: IconName; href: string }[] = [
  { key: "post", label: "Post", icon: "grid", href: "/create/post" },
  { key: "story", label: "Story", icon: "camera", href: "/create/story" },
  { key: "clip", label: "Clip", icon: "clips", href: "/create/clip" },
  { key: "live", label: "Live", icon: "live", href: "/create/live" },
  { key: "fundraiser", label: "Fundraiser", icon: "give", href: "/organisations" },
];

const SHEET_SPRING = { damping: 30, stiffness: 300, mass: 0.8 } as const;

export function CreateSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Cap + centre the sheet on wide screens (tablet / iPhone Duo) so the options
  // don't strand against one edge of an over-wide panel.
  const hInset = Math.max(10, (width - 520) / 2);
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const y = useSharedValue(height);
  const bd = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      bd.value = withTiming(1, { duration: 200 });
      y.value = reduce ? 0 : withSpring(0, SHEET_SPRING);
    } else if (mounted) {
      bd.value = withTiming(0, { duration: 180 });
      y.value = withTiming(height, { duration: 220, easing: Easing.in(Easing.cubic) }, (f) => {
        if (f) runOnJS(setMounted)(false);
      });
    }
  }, [visible]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      y.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 110 || e.velocityY > 800) runOnJS(onClose)();
      else y.value = withSpring(0, SHEET_SPRING);
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const bdStyle = useAnimatedStyle(() => ({ opacity: bd.value }));

  if (!mounted) return null;

  const pick = (href: string) => {
    onClose();
    router.push(href as never);
  };

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.55)" }, bdStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close create menu" />
      </Animated.View>
      <Animated.View
        style={[
          { position: "absolute", left: hInset, right: hInset, bottom: insets.bottom + 10, backgroundColor: "transparent", borderRadius: 24, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: tc.foreground + "12", paddingBottom: 8, paddingTop: 8 },
          sheetStyle,
        ]}
      >
        <GlassFill />
        {/* On web an absolutely-positioned sibling (GlassFill) paints ABOVE
            static siblings, hiding the content behind the frosted panel. A
            relative, raised stacking context keeps the handle + options on top.
            Harmless on native (paint order already follows the tree). */}
        <View style={{ position: "relative", zIndex: 1 }}>
        <GestureDetector gesture={pan}>
          <View style={{ paddingTop: 4, paddingBottom: 8, alignItems: "center" }}>
            <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: tc.muted + "66" }} />
            <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 17, marginTop: 12 }}>Create</Text>
          </View>
        </GestureDetector>
        <View style={{ marginTop: 4 }}>
          {OPTIONS.map((o, i) => (
            <Pressable
              key={o.key}
              onPress={() => pick(o.href)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 24,
                paddingVertical: 16,
                borderTopWidth: i > 0 ? StyleSheet.hairlineWidth : 0,
                borderTopColor: tc.foreground + "12",
              }}
            >
              <View style={{ width: 26, height: 26, alignItems: "center", justifyContent: "center" }}>
                <AppIcon name={o.icon} size={26} color={tc.foreground} />
              </View>
              <Text style={{ color: tc.foreground, fontSize: 17, marginLeft: 18 }}>{o.label}</Text>
            </Pressable>
          ))}
        </View>
        </View>
      </Animated.View>
    </Modal>
  );
}
