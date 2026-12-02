import { View, Text, Pressable } from "react-native";
import { useAuth } from "@/lib/auth";
import { Placeholder } from "@/components/Placeholder";

export default function Profile() {
  const { user, signOut } = useAuth();
  return (
    <Placeholder
      title="Profile"
      subtitle="Your posts, achievements, interests and settings."
    >
      <View className="gap-2">
        <Text className="font-sans text-text-muted">
          Signed in as: {user?.name ?? user?.email ?? user?.id ?? "—"}
        </Text>
        <Pressable
          className="bg-danger rounded-xl py-3 items-center active:opacity-80 mt-4"
          onPress={signOut}
        >
          <Text className="text-white font-semibold">Sign out</Text>
        </Pressable>
      </View>
    </Placeholder>
  );
}
