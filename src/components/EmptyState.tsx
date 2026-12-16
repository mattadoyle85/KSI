/**
 * Centered message for when there's nothing real to show: an empty list, a
 * failed load, a missing record, or content that needs an account. Live builds
 * show this where a no-backend build shows sample content.
 */
import { Pressable, Text, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";

export function EmptyState({ icon, title, body, action }: {
  icon: IconName;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const tc = useThemeColors();
  return (
    <View className="items-center justify-center px-8 py-16 gap-2">
      <AppIcon name={icon} size={40} color={tc.muted} />
      <Text className="font-semibold text-lg text-foreground text-center mt-1">{title}</Text>
      {body ? <Text className="text-muted text-center">{body}</Text> : null}
      {action ? (
        <Pressable
          className="rounded-full px-6 py-3 mt-3"
          style={{ backgroundColor: colors.brand.bright }}
          accessibilityRole="button"
          onPress={action.onPress}
        >
          <Text className="font-bold" style={{ color: colors.brand.deep }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Asks a guest to sign in. Ending the guest session opens the welcome screen. */
export function SignInPrompt({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  const { signOut } = useAuth();
  return <EmptyState icon={icon} title={title} body={body} action={{ label: "Sign in", onPress: signOut }} />;
}
