import { View, Text, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { ActionRail } from "@/components/ActionRail";
import { Avatar } from "@/components/Avatar";
import { colors } from "@/theme/colors";

export default function Clips() {
  const insets = useSafeAreaInsets();
  const author = { id: "u3", name: "Fernando de Carvalho", handle: "fernandodecarvalho" };

  return (
    <View className="flex-1 bg-black">
      {/* "Video" surface placeholder */}
      <View className="absolute inset-0 items-center justify-center bg-brand-deep">
        <AppIcon name="clips" size={64} color="#1f352a" filled />
      </View>

      {/* Top row */}
      <View className="flex-row items-center justify-between px-4" style={{ paddingTop: insets.top + 8 }}>
        <View className="bg-black/40 px-4 py-1.5 rounded-full">
          <Text className="text-white font-semibold">Clips</Text>
        </View>
        <Pressable className="flex-row items-center gap-2 bg-black/40 px-3 py-1.5 rounded-full">
          <AppIcon name="mute" size={16} color="#fff" />
          <Text className="text-white text-sm">Tap for sound</Text>
        </Pressable>
      </View>

      {/* Right action rail */}
      <View className="absolute right-3" style={{ bottom: insets.bottom + 110 }}>
        <ActionRail
          actions={[
            { key: "give", icon: "give", label: "Give", gold: true },
            { key: "like", icon: "heart", count: 5 },
            { key: "comment", icon: "comment", count: 4 },
            { key: "share", icon: "share", label: "Share" },
            { key: "save", icon: "bookmark", label: "Save" },
            { key: "more", icon: "more", label: "More" },
          ]}
        />
      </View>

      {/* Author */}
      <View className="absolute left-4" style={{ bottom: insets.bottom + 110 }}>
        <View className="flex-row items-center gap-3">
          <Avatar author={author} size={40} ring="none" />
          <Text className="text-white font-semibold">{author.handle}</Text>
        </View>
      </View>
    </View>
  );
}
