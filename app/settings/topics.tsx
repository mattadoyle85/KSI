/**
 * Your topics (Settings → Account → Your topics). Pick three or more topics;
 * the Home "Topics" feed follows them. Selections persist to the user's
 * `interests` on the backend (PATCH /users/me) and optimistically into the auth
 * context. Selecting a card springs a check badge in.
 */
import { useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView, Platform, Alert } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { TOPICS, MIN_TOPICS, type Topic } from "@/features/topics/topics";

const CHECK_SPRING = { damping: 11, stiffness: 260, mass: 0.7 } as const;

function TopicCard({ topic, selected, onToggle }: { topic: Topic; selected: boolean; onToggle: () => void }) {
  const tc = useThemeColors();
  const s = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    s.value = selected ? withSpring(1, CHECK_SPRING) : withTiming(0, { duration: 120 });
  }, [selected]);

  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: s.value }));

  return (
    <View className="w-1/2 p-1.5">
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={topic.label}
        accessibilityState={{ selected }}
        className="rounded-2xl border p-4 h-28 justify-between"
        style={{
          borderColor: selected ? colors.brand.bright : tc.border,
          backgroundColor: selected ? colors.brand.bright + "14" : tc.foreground + "05",
        }}
      >
        <View className="flex-row items-start justify-between">
          <View
            className="w-10 h-10 rounded-full items-center justify-center"
            style={{ backgroundColor: selected ? colors.brand.bright + "22" : tc.foreground + "0d" }}
          >
            <AppIcon name={topic.icon} size={22} color={selected ? colors.brand.bright : tc.foreground} />
          </View>
          <Animated.View
            style={[{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.brand.bright }, checkStyle]}
          >
            <AppIcon name="check" size={15} color={colors.brand.deep} />
          </Animated.View>
        </View>
        <Text className="text-foreground font-semibold text-[15px]" numberOfLines={1}>{topic.label}</Text>
      </Pressable>
    </View>
  );
}

export default function TopicsScreen() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { user, patchUser } = useAuth();
  const [selected, setSelected] = useState<string[]>(user?.interests ?? []);
  const [saving, setSaving] = useState(false);

  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const canSave = selected.length >= MIN_TOPICS && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    patchUser({ interests: selected }); // optimistic
    try {
      if (env.apiConfigured) await api.patch("/users/me", { interests: selected });
      router.back();
    } catch {
      setSaving(false);
      if (Platform.OS === "web") {
        if (typeof window !== "undefined") window.alert("Couldn't save your topics\n\nPlease try again in a moment.");
      } else {
        Alert.alert("Couldn't save your topics", "Please try again in a moment.");
      }
    }
  };

  const remaining = Math.max(0, MIN_TOPICS - selected.length);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12 gap-1">
        <Pressable
          hitSlop={8}
          className="w-9 h-9 items-center justify-center"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/settings" as never))}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">Your topics</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false}>
        <View className="px-5 pt-2 pb-3">
          <Text className="text-muted text-[15px] leading-6">
            Choose three or more. Your Topics feed on Home follows them.
          </Text>
        </View>
        <View className="flex-row flex-wrap px-3.5">
          {TOPICS.map((t) => (
            <TopicCard key={t.id} topic={t} selected={selected.includes(t.id)} onToggle={() => toggle(t.id)} />
          ))}
        </View>
      </ScrollView>

      {/* Sticky Save */}
      <View className="absolute left-0 right-0 bottom-0 px-4 pt-3 border-t border-border bg-background" style={{ paddingBottom: insets.bottom + 10 }}>
        <Pressable
          onPress={save}
          disabled={!canSave}
          className="rounded-full py-3.5 items-center"
          style={{ backgroundColor: canSave ? colors.brand.bright : tc.foreground + "1a" }}
          accessibilityRole="button"
          accessibilityLabel="Save topics"
          accessibilityState={{ disabled: !canSave }}
        >
          <Text className="font-bold text-base" style={{ color: canSave ? colors.brand.deep : tc.muted }}>
            {saving ? "Saving…" : remaining > 0 ? `Choose ${remaining} more` : `Save ${selected.length} topics`}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
