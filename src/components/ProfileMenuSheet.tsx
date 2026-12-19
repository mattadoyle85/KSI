/**
 * Own-profile menu — the iOS-style sheet that slides up from the ☰ button in the
 * profile header. Rows link out to About KSI, Trust Center, Register your
 * organisation, My giving and Saved; Sign out sits apart at the bottom in red.
 * Mirrors PostMenuSheet's slide/backdrop/pan mechanics and the shared GlassFill
 * material, and honours reduce-motion.
 */
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { router } from "expo-router";
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { GlassFill } from "@/components/Glass";
import type { IconName } from "@/components/icons";
import { useThemeColors } from "@/theme/useTheme";

const SHEET_SPRING = { damping: 30, stiffness: 300, mass: 0.8 } as const;

type Row = { key: string; label: string; icon: IconName; danger?: boolean; onPress: () => void };

export function ProfileMenuSheet({
  visible,
  onClose,
  onSignOut,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  onSignOut: () => void;
  onSaved: () => void;
}) {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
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
    .onUpdate((e) => { y.value = Math.max(0, e.translationY); })
    .onEnd((e) => {
      if (e.translationY > 90 || e.velocityY > 800) runOnJS(onClose)();
      else y.value = withSpring(0, SHEET_SPRING);
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const bdStyle = useAnimatedStyle(() => ({ opacity: bd.value }));

  if (!mounted) return null;

  // Run the action after the sheet has dismissed, so the destination screen
  // isn't revealed under the closing animation.
  const closeThen = (fn: () => void) => {
    onClose();
    setTimeout(fn, 240);
  };

  const linkRows: Row[] = [
    { key: "about", label: "About KSI", icon: "info", onPress: () => closeThen(() => router.push("/about" as never)) },
    { key: "trust", label: "Trust Center", icon: "shield", onPress: () => closeThen(() => router.push("/trust" as never)) },
    { key: "org", label: "Register your organisation", icon: "globe", onPress: () => closeThen(() => router.push("/organisations" as never)) },
    { key: "giving", label: "My giving", icon: "give", onPress: () => closeThen(() => router.push("/activity?tab=giving" as never)) },
    { key: "saved", label: "Saved", icon: "bookmark", onPress: () => closeThen(onSaved) },
  ];

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.55)" }, bdStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View
        style={[
          { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "transparent", borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden", borderTopWidth: StyleSheet.hairlineWidth, borderColor: tc.foreground + "12", paddingBottom: insets.bottom + 6, paddingTop: 6 },
          sheetStyle,
        ]}
      >
        <GlassFill />
        <GestureDetector gesture={pan}>
          <View style={{ alignItems: "center", paddingVertical: 6 }}>
            <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: tc.muted + "66" }} />
          </View>
        </GestureDetector>

        <View style={{ paddingTop: 4 }}>
          {linkRows.map((r, i) => (
            <Pressable
              key={r.key}
              onPress={r.onPress}
              accessibilityRole="button"
              accessibilityLabel={r.label}
              android_ripple={{ color: tc.muted + "22" }}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 18,
                paddingHorizontal: 22,
                height: 58,
                borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: tc.foreground + "12",
                backgroundColor: pressed ? tc.muted + "14" : "transparent",
              })}
            >
              <AppIcon name={r.icon} size={24} color={tc.foreground} />
              <Text style={{ flex: 1, color: tc.foreground, fontSize: 17, fontWeight: "500" }}>{r.label}</Text>
              <AppIcon name="chevron" size={18} color={tc.muted} />
            </Pressable>
          ))}
        </View>

        {/* Sign out, set apart below the links. */}
        <View style={{ height: 7 }} />
        <Pressable
          onPress={() => closeThen(onSignOut)}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 18, paddingHorizontal: 22, height: 58, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tc.foreground + "12", backgroundColor: pressed ? tc.muted + "14" : "transparent" })}
        >
          <AppIcon name="logout" size={24} color={tc.danger} />
          <Text style={{ color: tc.danger, fontSize: 17, fontWeight: "600" }}>Sign out</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}
