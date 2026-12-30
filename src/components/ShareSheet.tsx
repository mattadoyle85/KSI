/**
 * Share sheet — a bottom sheet (Instagram-style) that slides up when you tap the
 * share icon. A search, a grid of people to send to (tap to "send", tap again to
 * undo), and a row of actions (Copy link, Add to story, Share to…, Messages).
 * Copy link and Share to… are real; the rest only pretend, so just a no-backend
 * build shows them. Honours reduce-motion.
 */
import { useMemo, useState, useEffect } from "react";
import { Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Clipboard from "expo-clipboard";
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { GlassFill } from "@/components/Glass";
import type { IconName } from "@/components/icons";
import { env } from "@/lib/env";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import type { Author } from "@/features/feed/types";

const GREEN = colors.brand.bright;
const SHEET_SPRING = { damping: 30, stiffness: 300, mass: 0.8 } as const;

const PEOPLE: Author[] = [
  { id: "p1", name: "Grace Okafor", handle: "grace" },
  { id: "p2", name: "Hope Mission", handle: "hope", verified: true },
  { id: "p3", name: "Samuel Adeyemi", handle: "samuel" },
  { id: "p4", name: "Joy Waters", handle: "joy" },
  { id: "p5", name: "Living River", handle: "river", verified: true },
  { id: "p6", name: "Daniel K.", handle: "daniel" },
  { id: "p7", name: "Ruth A.", handle: "ruth" },
  { id: "p8", name: "Esther N.", handle: "esther" },
  { id: "p9", name: "Josiah K.", handle: "josiah" },
];

const ACTIONS: { key: string; label: string; icon: IconName }[] = [
  { key: "copy", label: "Copy link", icon: "link" },
  { key: "story", label: "Add to story", icon: "create" },
  { key: "external", label: "Share to…", icon: "share" },
  { key: "message", label: "Messages", icon: "comment" },
];
const LIVE_ACTIONS = ACTIONS.filter((a) => a.key === "copy" || a.key === "external");

export function ShareSheet({ visible, onClose, link, title }: { visible: boolean; onClose: () => void; link: string; title?: string }) {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Centre + cap the sheet on wide screens (tablet / iPhone Duo); 0 inset on phones.
  const hInset = Math.max(0, (width - 560) / 2);
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [query, setQuery] = useState("");
  const [sent, setSent] = useState<Record<string, boolean>>({});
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
      if (e.translationY > 110 || e.velocityY > 800) runOnJS(onClose)();
      else y.value = withSpring(0, SHEET_SPRING);
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const bdStyle = useAnimatedStyle(() => ({ opacity: bd.value }));

  const people = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? PEOPLE.filter((p) => p.name.toLowerCase().includes(q) || p.handle.includes(q)) : PEOPLE;
  }, [query]);

  if (!mounted) return null;

  const runAction = async (key: string) => {
    try {
      if (key === "copy") {
        await Clipboard.setStringAsync(link);
        setCopied(true);
        return;
      }
      if (key === "external") {
        if (Platform.OS === "web") {
          const nav = globalThis.navigator as Navigator & { share?: (d: unknown) => Promise<void> };
          if (nav?.share) await nav.share({ title, text: title, url: link });
          else { await Clipboard.setStringAsync(link); setCopied(true); return; }
        } else {
          await Share.share(title ? { message: `${title}\n${link}` } : { message: link });
        }
      }
    } catch {
      return;
    }
    onClose();
  };

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.55)" }, bdStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close share sheet" />
      </Animated.View>
      <Animated.View
        style={[
          { position: "absolute", left: hInset, right: hInset, bottom: 0, maxHeight: "82%", backgroundColor: "transparent", borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden", borderTopWidth: StyleSheet.hairlineWidth, borderColor: tc.foreground + "12", paddingBottom: insets.bottom + 8, paddingTop: 8 },
          sheetStyle,
        ]}
      >
        <GlassFill />
        <GestureDetector gesture={pan}>
          <View style={{ alignItems: "center", paddingVertical: 6 }}>
            <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: tc.muted + "66" }} />
          </View>
        </GestureDetector>

        {env.sampleContent ? <>
        {/* Search */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 4 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: tc.foreground + "12", borderRadius: 999, paddingHorizontal: 14, height: 44 }}>
            <AppIcon name="search" size={16} color={tc.muted} />
            <TextInput value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor={tc.muted} style={{ flex: 1, color: tc.foreground, fontSize: 15 }} keyboardAppearance={scheme} />
          </View>
        </View>

        {/* People grid */}
        <ScrollView style={{ marginTop: 10 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 10, flexDirection: "row", flexWrap: "wrap" }} showsVerticalScrollIndicator={false}>
          {people.map((p) => {
            const on = sent[p.id];
            return (
              <Pressable key={p.id} onPress={() => setSent((s) => ({ ...s, [p.id]: !s[p.id] }))} style={{ width: "33.33%", alignItems: "center", paddingVertical: 10 }}>
                <View>
                  <Avatar author={p} size={72} ring="none" />
                  {on ? (
                    <View style={{ position: "absolute", right: 2, bottom: 2, width: 24, height: 24, borderRadius: 12, backgroundColor: GREEN, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: tc.card }}>
                      <AppIcon name="check" size={14} color={colors.brand.deep} />
                    </View>
                  ) : null}
                </View>
                <Text numberOfLines={1} style={{ color: tc.foreground, fontSize: 13, marginTop: 6, maxWidth: 96, textAlign: "center" }}>{p.name}</Text>
              </Pressable>
            );
          })}
          {people.length === 0 ? <Text style={{ color: tc.muted, width: "100%", textAlign: "center", paddingVertical: 20 }}>No one matches “{query}”.</Text> : null}
        </ScrollView>

        </> : null}

        {/* Action row */}
        <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tc.foreground + "12", paddingTop: 12 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 22 }}>
            {(env.sampleContent ? ACTIONS : LIVE_ACTIONS).map((a) => (
              <Pressable key={a.key} onPress={() => runAction(a.key)} style={{ alignItems: "center", width: 64 }}>
                <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: tc.foreground + "12", alignItems: "center", justifyContent: "center" }}>
                  <AppIcon name={a.key === "copy" && copied ? "check" : a.icon} size={24} color={a.key === "copy" && copied ? GREEN : tc.foreground} />
                </View>
                <Text numberOfLines={1} style={{ color: tc.muted, fontSize: 12, marginTop: 6 }}>{a.key === "copy" && copied ? "Copied" : a.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Animated.View>
    </Modal>
  );
}
