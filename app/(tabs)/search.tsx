import { useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";

const SEGMENTS = ["Posts", "Campaigns", "Charities", "Streams"] as const;

export default function Search() {
  const insets = useSafeAreaInsets();
  const [seg, setSeg] = useState<(typeof SEGMENTS)[number]>("Posts");
  const [q, setQ] = useState("");

  return (
    <View className="flex-1 bg-canvas-light dark:bg-canvas-dark" style={{ paddingTop: insets.top }}>
      <Text className="font-display text-3xl text-text-light dark:text-text-dark px-4 pt-2 pb-3">
        Discover
      </Text>

      <View className="mx-4 flex-row items-center gap-2 bg-black/20 dark:bg-white/5 border border-brand-100 rounded-2xl px-3 h-12">
        <AppIcon name="search" size={20} color={colors.text.muted} />
        <TextInput
          className="flex-1 font-sans text-text-light dark:text-text-dark"
          placeholder="Search people, charities and causes"
          placeholderTextColor={colors.text.muted}
          value={q}
          onChangeText={setQ}
        />
      </View>

      <View className="flex-row px-4 mt-4 border-b border-brand-100">
        {SEGMENTS.map((s) => {
          const active = s === seg;
          return (
            <Pressable key={s} className="mr-6 pb-2" onPress={() => setSeg(s)}>
              <Text
                className={active ? "font-semibold" : "font-medium"}
                style={{ color: active ? colors.brand.bright : colors.text.muted }}
              >
                {s}
              </Text>
              {active ? (
                <View
                  className="h-0.5 rounded-full mt-1.5"
                  style={{ backgroundColor: colors.brand.bright }}
                />
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerClassName="p-4">
        <View className="flex-row flex-wrap -m-1">
          {Array.from({ length: 9 }).map((_, i) => (
            <View key={i} className="w-1/3 p-1">
              <View
                className="aspect-square rounded-lg"
                style={{ backgroundColor: i % 2 ? "#14241c" : "#172a20" }}
              />
            </View>
          ))}
        </View>
        <Text className="text-center text-text-muted mt-6 font-sans">
          {q ? `Results for "${q}" (${seg})` : `Browse ${seg.toLowerCase()}`}
        </Text>
      </ScrollView>
    </View>
  );
}
