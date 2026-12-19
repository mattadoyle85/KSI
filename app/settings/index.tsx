/**
 * Settings — reached from the cog on your own profile. Account actions, a
 * theme toggle, and sign out. Sign out clears the session; the root navigator's
 * auth guard then swaps to the (auth) flow automatically, so no navigation is
 * needed here.
 */
import { View, Text, Pressable, ScrollView, Alert, Platform } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useAuth } from "@/lib/auth";

function SectionLabel({ children }: { children: string }) {
  return <Text className="text-xs font-semibold uppercase tracking-wide text-muted px-4 pt-6 pb-2">{children}</Text>;
}

function Row({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: IconName;
  label: string;
  hint?: string;
  onPress: () => void;
}) {
  const tc = useThemeColors();
  return (
    <Pressable
      className="flex-row items-center gap-4 px-4 py-3.5 active:opacity-70"
      onPress={onPress}
    >
      <View className="w-9 h-9 rounded-full items-center justify-center" style={{ backgroundColor: tc.foreground + "0d" }}>
        <AppIcon name={icon} size={20} color={tc.foreground} />
      </View>
      <View className="flex-1">
        <Text className="text-foreground text-base">{label}</Text>
        {hint ? <Text className="text-sm text-muted" numberOfLines={1}>{hint}</Text> : null}
      </View>
      <AppIcon name="chevron" size={18} color={tc.muted} />
    </Pressable>
  );
}

export default function Settings() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { signOut, user } = useAuth();

  const confirmSignOut = () => {
    // react-native-web's Alert.alert with buttons is a no-op (the callbacks
    // never fire), so on web use the DOM confirm — otherwise the button does
    // nothing. Native keeps the proper action sheet.
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || window.confirm("Sign out? You'll need to sign in again to use your account.")) {
        signOut();
      }
      return;
    }
    Alert.alert("Sign out", "You'll need to sign in again to use your account.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
    ]);
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12 gap-1">
        <Pressable
          hitSlop={8}
          className="w-9 h-9 items-center justify-center"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
        >
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">Settings</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <SectionLabel>Account</SectionLabel>
        <Row icon="profile" label="Edit profile" hint={user?.name ?? "Name, bio and photo"} onPress={() => router.push("/profile/edit")} />
        <Row icon="give" label="Payment methods" hint="Saved cards for giving" onPress={() => router.push("/settings/payment-methods" as never)} />

        <SectionLabel>Appearance</SectionLabel>
        <View className="px-4 py-1">
          <ThemeToggle />
        </View>

        <View className="px-4 mt-10">
          <Pressable
            onPress={confirmSignOut}
            className="border border-border rounded-full py-3 items-center active:opacity-70"
          >
            <Text className="font-semibold" style={{ color: colors.danger }}>Sign out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
