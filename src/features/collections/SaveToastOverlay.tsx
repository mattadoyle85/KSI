/**
 * Global save toast — the small pill that slides up from above the tab bar when
 * you one-tap-save a post ("Saved · Add to collection"), or unsave it ("Removed
 * from saved"). Driven by the module-level saveToast store and mounted once in
 * the tabs layout. Tapping "Add to collection" opens that post's sheet.
 */
import { useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useSaveToast, dismissSaveToast } from "./saveToast";

export function SaveToast() {
  const insets = useSafeAreaInsets();
  const tc = useThemeColors();
  const reduce = useReducedMotion();
  const toast = useSaveToast();
  const [mounted, setMounted] = useState(!!toast);
  const y = useSharedValue(40);
  const op = useSharedValue(0);

  useEffect(() => {
    if (toast) {
      setMounted(true);
      op.value = withTiming(1, { duration: 160 });
      y.value = reduce ? 0 : withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) });
    } else if (mounted) {
      op.value = withTiming(0, { duration: 160 });
      y.value = withTiming(40, { duration: 200, easing: Easing.in(Easing.cubic) });
      const t = setTimeout(() => setMounted(false), 210);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast?.id, toast == null]);

  const style = useAnimatedStyle(() => ({ opacity: op.value, transform: [{ translateY: y.value }] }));

  if (!mounted) return null;

  // Hold the last toast's content through the exit animation.
  const saved = toast?.saved ?? true;
  const onAdd = toast?.onAddToCollection;

  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 84, alignItems: "center", zIndex: 60 }}
    >
      <Animated.View
        style={[
          {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            maxWidth: 440,
            backgroundColor: tc.card,
            borderWidth: 1,
            borderColor: tc.foreground + "1f",
            borderRadius: 14,
            paddingLeft: 14,
            paddingRight: saved && onAdd ? 6 : 14,
            paddingVertical: 10,
            marginHorizontal: 16,
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 5 },
            elevation: 8,
          },
          style,
        ]}
      >
        <AppIcon name="bookmark" size={18} color={saved ? colors.gold.DEFAULT : tc.muted} filled={saved} />
        <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 14 }}>
          {saved ? "Saved" : "Removed from saved"}
        </Text>
        {saved && onAdd ? (
          <Pressable
            onPress={() => {
              dismissSaveToast();
              onAdd();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Add to collection"
            style={({ pressed }) => ({
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 6,
              marginLeft: 2,
              backgroundColor: pressed ? colors.brand.bright + "22" : "transparent",
            })}
          >
            <Text style={{ color: colors.brand.bright, fontWeight: "800", fontSize: 13 }}>Add to collection</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}
