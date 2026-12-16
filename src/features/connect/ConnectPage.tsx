import type { ReactNode } from "react";
import { View, Text, Pressable, ActivityIndicator, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/theme/colors";

/**
 * Stripe always returns to the web pages, even when onboarding began in the
 * native app. On a phone's browser, offer a way back into the app.
 */
export const isMobileWeb =
  Platform.OS === "web" &&
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
    // Safari on larger screens reports itself as a Mac, but no Mac has a touchscreen.
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

/** Same tab, because Linking.openURL opens a new one, which the in-app browser won't hand back to the app. */
export const openInApp = (link: string) => window.location.assign(link);

export function ConnectButton({ label, onPress, busy, secondary }: {
  label: string; onPress: () => void; busy?: boolean; secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className={`rounded-full px-7 py-3.5 items-center ${secondary ? "border border-border" : ""}`}
      style={secondary ? undefined : { backgroundColor: colors.brand.bright }}
      disabled={busy}
      onPress={onPress}
    >
      {busy ? (
        <ActivityIndicator color={colors.brand.deep} />
      ) : (
        <Text className={`font-bold ${secondary ? "text-foreground" : ""}`} style={secondary ? undefined : { color: colors.brand.deep }}>{label}</Text>
      )}
    </Pressable>
  );
}

/** Centred message + actions, shared by /connect/return and /connect/refresh. */
export function ConnectPage({ title, body, error, children }: {
  title: string; body: string; error?: string | null; children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background items-center justify-center px-6" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View className="w-full gap-4" style={{ maxWidth: 420 }}>
        <Text className="font-display text-3xl text-foreground text-center">{title}</Text>
        <Text className="text-[15px] leading-6 text-muted text-center">{body}</Text>
        {error ? (
          <Text accessibilityRole="alert" className="text-[15px] leading-6 text-foreground font-semibold text-center">{error}</Text>
        ) : null}
        <View className="gap-3 mt-2">{children}</View>
      </View>
    </View>
  );
}
