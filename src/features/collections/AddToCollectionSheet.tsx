/**
 * "Add to collection" bottom sheet — Instagram's save-to-collection flow.
 * Opens from the Save (bookmark) button: pick which collections a post belongs
 * to, and create new ones. The default "Saved" collection mirrors the post's
 * server-side saved flag (onToggleSaved); named collections are held in the
 * local collections store until a backend lands.
 *
 * Two modes: the collection list, and a "New collection" create form (name +
 * an "add people" stub, matching IG). Slide / backdrop / pan-to-dismiss mirror
 * PostMenuSheet.
 */
import { useEffect, useState } from "react";
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { GlassFill } from "@/components/Glass";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import {
  createCollection,
  togglePostInCollection,
  useCollectionsState,
  postInCollection,
  collectionSize,
  type Collection,
} from "./store";

const SHEET_SPRING = { damping: 30, stiffness: 300, mass: 0.8 } as const;

function CheckCircle({ on }: { on: boolean }) {
  const tc = useThemeColors();
  return (
    <View
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        borderWidth: on ? 0 : 2,
        borderColor: tc.muted + "88",
        backgroundColor: on ? colors.brand.bright : "transparent",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {on ? <AppIcon name="check" size={16} color={colors.brand.deep} /> : null}
    </View>
  );
}

function Row({
  title,
  subtitle,
  on,
  onPress,
  icon,
  letter,
}: {
  title: string;
  subtitle: string;
  on: boolean;
  onPress: () => void;
  icon?: "bookmark";
  letter?: string;
}) {
  const tc = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingHorizontal: 20,
        paddingVertical: 10,
      }}
    >
      <View style={{ width: 52, height: 52, borderRadius: 10, overflow: "hidden", backgroundColor: tc.foreground + "12", alignItems: "center", justifyContent: "center" }}>
        {icon ? (
          <AppIcon name="bookmark" size={24} color={tc.muted} filled />
        ) : (
          <Text style={{ color: tc.foreground, fontSize: 20, fontWeight: "800" }}>{letter}</Text>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 15 }} numberOfLines={1}>{title}</Text>
        <Text style={{ color: tc.muted, fontSize: 13, marginTop: 1 }}>{subtitle}</Text>
      </View>
      <CheckCircle on={on} />
    </Pressable>
  );
}

export function AddToCollectionSheet({
  visible,
  onClose,
  postId,
  saved,
  onToggleSaved,
}: {
  visible: boolean;
  onClose: () => void;
  postId: string;
  saved: boolean;
  onToggleSaved: () => void;
}) {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Centre + cap the sheet on wide screens (tablet / unfolded iPhone Duo) so the
  // rows sit in a comfortable centred column instead of stretching edge-to-edge;
  // 0 inset on phones and narrow viewports (matches the other bottom sheets).
  const hInset = Math.max(0, (width - 560) / 2);
  const reduce = useReducedMotion();
  const state = useCollectionsState();
  const [mounted, setMounted] = useState(visible);
  const [mode, setMode] = useState<"list" | "create">("list");
  const [name, setName] = useState("");
  const y = useSharedValue(height);
  const bd = useSharedValue(0);
  const kb = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      setMode("list");
      setName("");
      bd.value = withTiming(1, { duration: 200 });
      y.value = reduce ? 0 : withSpring(0, SHEET_SPRING);
    } else if (mounted) {
      Keyboard.dismiss();
      bd.value = withTiming(0, { duration: 180 });
      y.value = withTiming(height, { duration: 220, easing: Easing.in(Easing.cubic) }, (f) => {
        if (f) runOnJS(setMounted)(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Lift the sheet above the keyboard on native (web keyboards don't overlay).
  useEffect(() => {
    if (Platform.OS === "web") return;
    const show = Keyboard.addListener("keyboardDidShow", (e) => { kb.value = withTiming(-e.endCoordinates.height + insets.bottom, { duration: 180 }); });
    const hide = Keyboard.addListener("keyboardDidHide", () => { kb.value = withTiming(0, { duration: 180 }); });
    return () => { show.remove(); hide.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pan = Gesture.Pan()
    .onUpdate((e) => { y.value = Math.max(0, e.translationY); })
    .onEnd((e) => {
      if (e.translationY > 90 || e.velocityY > 800) runOnJS(onClose)();
      else y.value = withSpring(0, SHEET_SPRING);
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value + kb.value }] }));
  const bdStyle = useAnimatedStyle(() => ({ opacity: bd.value }));

  if (!mounted) return null;

  const trimmed = name.trim();
  const saveNew = () => {
    if (!trimmed) return;
    createCollection(trimmed, postId);
    Keyboard.dismiss();
    setName("");
    setMode("list");
  };

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.55)" }, bdStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>

      <Animated.View
        style={[
          { position: "absolute", left: hInset, right: hInset, bottom: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden", borderTopWidth: StyleSheet.hairlineWidth, borderColor: tc.foreground + "12", paddingBottom: insets.bottom + 10, paddingTop: 6, maxHeight: height * 0.8 },
          sheetStyle,
        ]}
      >
        <GlassFill />
        <GestureDetector gesture={pan}>
          <View style={{ alignItems: "center", paddingVertical: 6 }}>
            <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: tc.muted + "66" }} />
          </View>
        </GestureDetector>

        {mode === "list" ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8 }}>
              <Text style={{ color: tc.foreground, fontSize: 18, fontWeight: "800" }}>Add to collection</Text>
              <Pressable hitSlop={8} onPress={() => setMode("create")} accessibilityRole="button" accessibilityLabel="New collection">
                <Text style={{ color: colors.brand.bright, fontWeight: "700", fontSize: 15 }}>New Collection</Text>
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: height * 0.56 }}>
              <Row
                title="Saved"
                subtitle="Private"
                icon="bookmark"
                on={saved}
                onPress={onToggleSaved}
              />
              {state.collections.map((c: Collection) => (
                <Row
                  key={c.id}
                  title={c.name}
                  subtitle={`Private · ${collectionSize(state, c.id)} saved`}
                  letter={(c.name[0] || "?").toUpperCase()}
                  on={postInCollection(state, c.id, postId)}
                  onPress={() => togglePostInCollection(c.id, postId)}
                />
              ))}
              <View style={{ height: 8 }} />
            </ScrollView>
          </>
        ) : (
          <View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 2, paddingBottom: 10 }}>
              <Pressable hitSlop={8} onPress={() => { setMode("list"); setName(""); Keyboard.dismiss(); }} accessibilityRole="button" accessibilityLabel="Cancel">
                <Text style={{ color: tc.foreground, fontSize: 15 }}>Cancel</Text>
              </Pressable>
              <Text style={{ color: tc.foreground, fontSize: 16, fontWeight: "800" }}>New collection</Text>
              <Pressable hitSlop={8} onPress={saveNew} disabled={!trimmed} accessibilityRole="button" accessibilityState={{ disabled: !trimmed }}>
                <Text style={{ color: trimmed ? colors.brand.bright : tc.muted, fontSize: 15, fontWeight: "700" }}>Save</Text>
              </Pressable>
            </View>

            <View style={{ paddingHorizontal: 16 }}>
              <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: tc.foreground + "22", borderRadius: 14, paddingHorizontal: 14, height: 56 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: tc.muted, fontSize: 11 }}>Collection name</Text>
                  <TextInput
                    autoFocus
                    value={name}
                    onChangeText={(t) => setName(t.slice(0, 40))}
                    placeholder="e.g. Sermons"
                    placeholderTextColor={tc.muted}
                    keyboardAppearance={scheme}
                    returnKeyType="done"
                    onSubmitEditing={saveNew}
                    style={{ color: tc.foreground, fontSize: 16, paddingVertical: 2, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) }}
                  />
                </View>
                <Text style={{ color: tc.muted, fontSize: 12, marginLeft: 8 }}>{name.length}/40</Text>
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16, marginTop: 6, opacity: 0.55 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: tc.foreground + "12" }}>
                  <AppIcon name="profile" size={22} color={tc.foreground} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 15 }}>Add people to collection</Text>
                  <Text style={{ color: tc.muted, fontSize: 13 }}>Save to a collection together (coming soon)</Text>
                </View>
                <AppIcon name="chevron" size={18} color={tc.muted} />
              </View>
            </View>
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}
