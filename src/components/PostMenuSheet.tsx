/**
 * Post "more" (•••) action sheet — the iOS-style menu that slides up from the
 * More button on a post. Copy link (with a brief "Link copied" state), then
 * Report + Block for others' posts, or Delete for your own, with destructive
 * rows in red and a separated Cancel. Honours reduce-motion. Mirrors the
 * ShareSheet slide/backdrop mechanics.
 */
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Clipboard from "expo-clipboard";
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { GlassFill } from "@/components/Glass";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

const SHEET_SPRING = { damping: 30, stiffness: 300, mass: 0.8 } as const;

type Row = { key: string; label: string; icon: IconName; danger?: boolean; onPress: () => void };

export function PostMenuSheet({
  visible,
  onClose,
  link,
  isOwn,
  authorName,
  onReport,
  onBlock,
  onDelete,
}: {
  visible: boolean;
  onClose: () => void;
  link: string;
  isOwn: boolean;
  authorName: string;
  onReport: () => void;
  onBlock: () => void;
  onDelete: () => void;
}) {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Centre + cap the sheet on wide screens (tablet / iPhone Duo); 0 inset on phones.
  const hInset = Math.max(0, (width - 560) / 2);
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [copied, setCopied] = useState(false);
  const y = useSharedValue(height);
  const bd = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      setCopied(false);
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

  // Fire an action after the sheet has closed so any follow-up (an alert, a
  // navigation) isn't obscured by the dismiss animation.
  const closeThen = (fn: () => void) => {
    onClose();
    setTimeout(fn, 240);
  };

  const copyLink = async () => {
    try {
      await Clipboard.setStringAsync(link);
    } catch {
      /* ignore */
    }
    setCopied(true);
    setTimeout(onClose, 650);
  };

  const rows: Row[] = [
    { key: "copy", label: copied ? "Link copied" : "Copy link", icon: copied ? "check" : "link", onPress: copyLink },
    ...(isOwn
      ? [{ key: "delete", label: "Delete", icon: "trash" as IconName, danger: true, onPress: () => closeThen(onDelete) }]
      : [
          { key: "report", label: "Report", icon: "flag" as IconName, danger: true, onPress: () => closeThen(onReport) },
          { key: "block", label: `Block ${authorName}`, icon: "block" as IconName, danger: true, onPress: () => closeThen(onBlock) },
        ]),
  ];

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.55)" }, bdStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View
        style={[
          { position: "absolute", left: hInset, right: hInset, bottom: 0, backgroundColor: "transparent", borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden", borderTopWidth: StyleSheet.hairlineWidth, borderColor: tc.foreground + "12", paddingBottom: insets.bottom + 6, paddingTop: 6 },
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
          {rows.map((r, i) => {
            const color = r.danger ? tc.danger : tc.foreground;
            return (
              <Pressable
                key={r.key}
                onPress={r.onPress}
                android_ripple={{ color: tc.muted + "22" }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 22,
                  height: 58,
                  borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
                  borderTopColor: tc.foreground + "12",
                }}
              >
                <View style={{ width: 24, height: 24, alignItems: "center", justifyContent: "center" }}>
                  <AppIcon name={r.icon} size={24} color={r.key === "copy" && copied ? colors.brand.bright : color} />
                </View>
                <Text style={{ color: r.key === "copy" && copied ? tc.foreground : color, fontSize: 17, fontWeight: r.danger ? "600" : "500", marginLeft: 18 }}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Cancel, set apart by a slightly stronger divider (kept translucent so
            the glass still shows through). */}
        <View style={{ height: 7 }} />
        <Pressable
          onPress={onClose}
          style={{ paddingHorizontal: 22, height: 56, justifyContent: "center", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tc.foreground + "12" }}
        >
          <Text style={{ color: tc.foreground, fontSize: 17, fontWeight: "600" }}>Cancel</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}
