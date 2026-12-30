/**
 * Preferences card — an adaptation of beUI Pro's native-settings-screen (via the
 * beui-pro MCP), rebuilt on NativeWind. The assistant surfaces it when you ask
 * about settings/reminders/appearance: grouped rows with beUI-style animated
 * switches (a heavy thumb that slides and stretches on press), a value row for
 * Theme that drives the real app theme, and a search that filters the rows as
 * you type. Honours reduce-motion.
 */
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import Animated, {
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { useThemeMode, type ThemeColors, type ThemeMode } from "@/theme/useTheme";

const GREEN = colors.brand.bright;
const THUMB_SPRING = { stiffness: 800, damping: 80, mass: 4 } as const;
const PRESS_SPRING = { stiffness: 500, damping: 30, mass: 0.6 } as const;

/* ------------------------------------------------------------- beUI switch */

function Toggle({ on, onChange, tc }: { on: boolean; onChange: (v: boolean) => void; tc: ThemeColors }) {
  const reduce = useReducedMotion();
  const pos = useSharedValue(on ? 1 : 0);
  const press = useSharedValue(0);
  const W = 46, H = 27, PAD = 3.5, THUMB = 20;
  const travel = W - PAD * 2 - THUMB;
  useEffect(() => {
    pos.value = reduce ? (on ? 1 : 0) : withSpring(on ? 1 : 0, THUMB_SPRING);
  }, [on, reduce]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(pos.value, [0, 1], [tc.muted, GREEN]),
  }));
  const thumbStyle = useAnimatedStyle(() => {
    const stretch = 4 * press.value;
    return {
      width: THUMB + stretch,
      transform: [{ translateX: pos.value * travel + (on ? -stretch : 0) }, { scale: 1 - 0.1 * press.value }],
    };
  });
  return (
    <Pressable
      onPress={() => onChange(!on)}
      onPressIn={() => { if (!reduce) press.value = withSpring(1, PRESS_SPRING); }}
      onPressOut={() => { press.value = withSpring(0, PRESS_SPRING); }}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
    >
      <Animated.View style={[{ width: W, height: H, borderRadius: H / 2, justifyContent: "center" }, trackStyle]}>
        <Animated.View style={[{ position: "absolute", left: PAD, height: THUMB, borderRadius: THUMB / 2, backgroundColor: "#fff", boxShadow: "0 2px 4px rgba(0,0,0,0.18)" }, thumbStyle]} />
      </Animated.View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------- rows */

type RowDef = { id: string; icon: IconName; label: string; kind: "switch" | "theme" };

const GROUPS: { title: string; rows: RowDef[] }[] = [
  {
    title: "Giving",
    rows: [
      { id: "reminders", icon: "bell", label: "Monthly giving reminders", kind: "switch" },
      { id: "receipts", icon: "mail", label: "Email me receipts", kind: "switch" },
      { id: "roundup", icon: "give", label: "Round up my gifts", kind: "switch" },
    ],
  },
  {
    title: "Faith",
    rows: [
      { id: "prayer", icon: "heart", label: "Daily prayer prompt", kind: "switch" },
      { id: "verse", icon: "document", label: "Verse of the day", kind: "switch" },
    ],
  },
  {
    title: "Appearance",
    rows: [{ id: "theme", icon: "sparkles", label: "Theme", kind: "theme" }],
  },
];

const DEFAULTS: Record<string, boolean> = { reminders: true, receipts: true, roundup: false, prayer: true, verse: false };
const THEME_ORDER: ThemeMode[] = ["system", "light", "dark"];
const THEME_LABEL: Record<ThemeMode, string> = { system: "System", light: "Light", dark: "Dark" };

function Row({ row, tc, on, onToggle, themeMode, onCycleTheme, divider }: {
  row: RowDef;
  tc: ThemeColors;
  on: boolean;
  onToggle: (v: boolean) => void;
  themeMode: ThemeMode;
  onCycleTheme: () => void;
  divider: boolean;
}) {
  const content = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: divider ? 1 : 0, borderTopColor: tc.border }}>
      <View style={{ width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: tc.muted + "1f" }}>
        <AppIcon name={row.icon} size={16} color={tc.foreground} />
      </View>
      <Text style={{ flex: 1, color: tc.foreground, fontSize: 14 }}>{row.label}</Text>
      {row.kind === "switch" ? (
        <Toggle on={on} onChange={onToggle} tc={tc} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Text style={{ color: tc.muted, fontSize: 13 }}>{THEME_LABEL[themeMode]}</Text>
          <AppIcon name="chevron" size={16} color={tc.muted} />
        </View>
      )}
    </View>
  );
  return row.kind === "theme" ? (
    <Pressable onPress={onCycleTheme}>{content}</Pressable>
  ) : (
    content
  );
}

/* ------------------------------------------------------------------- card */

export function SettingsCard({ tc }: { tc: ThemeColors }) {
  const { mode, setMode, scheme } = useThemeMode();
  const [values, setValues] = useState<Record<string, boolean>>(DEFAULTS);
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GROUPS;
    return GROUPS.map((g) => ({ ...g, rows: g.rows.filter((r) => r.label.toLowerCase().includes(q)) })).filter((g) => g.rows.length > 0);
  }, [query]);

  const cycleTheme = () => setMode(THEME_ORDER[(THEME_ORDER.indexOf(mode) + 1) % THEME_ORDER.length]);

  return (
    <View style={{ backgroundColor: tc.card, borderRadius: 16, borderWidth: 1, borderColor: tc.border, padding: 14, gap: 12, maxWidth: 320 }}>
      {/* Search */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: tc.background, borderRadius: 12, borderWidth: 1, borderColor: tc.border, paddingHorizontal: 12, height: 40 }}>
        <AppIcon name="search" size={16} color={tc.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search settings"
          placeholderTextColor={tc.muted}
          style={{ flex: 1, color: tc.foreground, fontSize: 14 }}
          keyboardAppearance={scheme}
        />
      </View>

      {groups.length === 0 ? (
        <Text style={{ color: tc.muted, fontSize: 13, textAlign: "center", paddingVertical: 12 }}>No settings match “{query}”.</Text>
      ) : (
        groups.map((g) => (
          <Animated.View key={g.title} entering={FadeIn.duration(160)} style={{ gap: 6 }}>
            <Text style={{ color: tc.muted, fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.6, paddingHorizontal: 2 }}>{g.title}</Text>
            <View style={{ borderRadius: 14, borderWidth: 1, borderColor: tc.border, overflow: "hidden" }}>
              {g.rows.map((row, i) => (
                <Row
                  key={row.id}
                  row={row}
                  tc={tc}
                  on={values[row.id] ?? false}
                  onToggle={(v) => setValues((s) => ({ ...s, [row.id]: v }))}
                  themeMode={mode}
                  onCycleTheme={cycleTheme}
                  divider={i > 0}
                />
              ))}
            </View>
          </Animated.View>
        ))
      )}
    </View>
  );
}
