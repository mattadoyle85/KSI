import type { ReactNode } from "react";
import { View, Text, Pressable, type GestureResponderEvent } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { colors } from "@/theme/colors";
import { compact } from "@/lib/format";

/**
 * Right-side vertical action rail used on Clips and in the live room. The first
 * item is the signature gold "Give" button; the rest are white outline icons
 * with optional counts (like / comment / share / save).
 */
export type RailAction = {
  key: string;
  icon?: IconName;
  label?: string;
  count?: number;
  active?: boolean;
  gold?: boolean;
  onPress?: (e: GestureResponderEvent) => void;
  /** A custom slot (e.g. an animated HeartButton/SaveButton) rendered in place of the default icon. */
  node?: ReactNode;
};

export function ActionRail({ actions }: { actions: RailAction[] }) {
  return (
    <View className="items-center gap-5">
      {actions.map((a) =>
        a.node ? (
          <View key={a.key} className="items-center">
            {a.node}
          </View>
        ) : (
        <Pressable
          key={a.key}
          className="items-center gap-1"
          onPress={a.onPress}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`${a.label ?? a.key}${a.count != null ? `, ${a.count}` : ""}`}
          accessibilityState={{ selected: !!a.active }}
        >
          {a.gold ? (
            <View className="w-12 h-12 rounded-full items-center justify-center bg-gold">
              <AppIcon name={a.icon!} size={24} color="#0a1410" filled />
            </View>
          ) : (
            <AppIcon
              name={a.icon!}
              size={30}
              color={a.active ? colors.brand.bright : "#ffffff"}
              filled={a.active}
            />
          )}
          {a.count != null ? (
            <Text className="text-white text-xs font-semibold">{compact(a.count)}</Text>
          ) : null}
          {a.label ? <Text className="text-white text-[11px] font-medium">{a.label}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}
