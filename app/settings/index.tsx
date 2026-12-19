/**
 * Settings — reached from the cog on your own profile. Account (email, password,
 * your topics, payment methods), notification toggles, appearance, legal,
 * privacy (blocked accounts, export, delete) and sign out. Sign out clears the
 * session; the root navigator's auth guard then swaps to the (auth) flow.
 */
import { useState } from "react";
import { View, Text, Pressable, ScrollView, Alert, Platform, Switch, ActivityIndicator, Linking } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import type { IconName } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { appVersion } from "@/lib/appVersion";
import { useNotificationPrefs } from "@/features/settings/useNotificationPrefs";
import { exportMyData, deleteMyAccount } from "@/features/settings/account";

const WEBSITE = "https://kingdomseedinternational.org";
const SUPPORT_EMAIL = "trust@kingdomseedinternational.org";

/** web-safe confirm (RN Alert buttons are a no-op on react-native-web). */
function confirmAsync(title: string, message: string, confirmLabel: string, destructive = false): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(typeof window === "undefined" ? false : window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
    ]);
  });
}

function notify(title: string, message: string) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

function SectionLabel({ children }: { children: string }) {
  return <Text className="text-xs font-semibold uppercase tracking-wide text-muted px-4 pt-7 pb-2">{children}</Text>;
}

function Row({ icon, label, hint, danger, onPress }: { icon: IconName; label: string; hint?: string; danger?: boolean; onPress: () => void }) {
  const tc = useThemeColors();
  const color = danger ? tc.danger : tc.foreground;
  return (
    <Pressable className="flex-row items-center gap-4 px-4 py-3.5 active:opacity-70" onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <View className="w-9 h-9 rounded-full items-center justify-center" style={{ backgroundColor: color + "0d" }}>
        <AppIcon name={icon} size={20} color={color} />
      </View>
      <View className="flex-1">
        <Text className="text-base" style={{ color }}>{label}</Text>
        {hint ? <Text className="text-sm text-muted" numberOfLines={1}>{hint}</Text> : null}
      </View>
      <AppIcon name="chevron" size={18} color={tc.muted} />
    </Pressable>
  );
}

function InfoRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const tc = useThemeColors();
  return (
    <View className="flex-row items-center gap-4 px-4 py-3.5">
      <View className="w-9 h-9 rounded-full items-center justify-center" style={{ backgroundColor: tc.foreground + "0d" }}>
        <AppIcon name={icon} size={20} color={tc.foreground} />
      </View>
      <View className="flex-1">
        <Text className="text-foreground text-base">{label}</Text>
      </View>
      <Text className="text-sm text-muted" numberOfLines={1}>{value}</Text>
    </View>
  );
}

function ToggleRow({ label, hint, value, onValueChange }: { label: string; hint: string; value: boolean; onValueChange: () => void }) {
  return (
    <View className="flex-row items-center gap-4 px-4 py-3">
      <View className="flex-1 pr-2">
        <Text className="text-foreground text-base">{label}</Text>
        <Text className="text-sm text-muted">{hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: colors.brand.bright, false: "#555" }}
        thumbColor="#ffffff"
        accessibilityLabel={label}
      />
    </View>
  );
}

export default function Settings() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { signOut, user } = useAuth();
  const { value: notif, toggle: toggleNotif, settings: notifSettings } = useNotificationPrefs();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const open = (url: string) => Linking.openURL(url).catch(() => {});

  const confirmSignOut = async () => {
    if (await confirmAsync("Sign out", "You'll need to sign in again to use your account.", "Sign out", true)) signOut();
  };

  const changePassword = async () => {
    const email = user?.email;
    if (!email) {
      notify("Add an email first", "Your account needs an email address before you can reset your password.");
      return;
    }
    if (!env.firebaseEnabled) {
      notify("Not available here", "Password changes are handled by email and aren't available in this demo build.");
      return;
    }
    if (!(await confirmAsync("Change password", `We'll email ${email} a secure link to set a new password. Continue?`, "Send email"))) return;
    try {
      await firebaseAuth.resetPassword(email);
      notify("Check your email", `We've sent a password-reset link to ${email}.`);
    } catch {
      notify("Couldn't send the email", "Please try again in a moment.");
    }
  };

  const doExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportMyData();
    } catch {
      notify("Export unavailable", "We couldn't prepare your data export just now. Please try again later.");
    } finally {
      setExporting(false);
    }
  };

  const doDelete = async () => {
    if (deleting) return;
    const ok = await confirmAsync(
      "Delete account",
      "This permanently deletes your account and your posts, comments and saved items. This cannot be undone.",
      "Delete account",
      true
    );
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteMyAccount();
      notify("Account deleted", "Your account has been removed. You've been signed out.");
      signOut();
    } catch {
      setDeleting(false);
      notify("Couldn't delete your account", "Something went wrong. Please try again, or email support.");
    }
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12 gap-1">
        <Pressable
          hitSlop={8}
          className="w-9 h-9 items-center justify-center"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">Settings</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
        <SectionLabel>Account</SectionLabel>
        <Row icon="profile" label="Edit profile" hint={user?.name ?? "Name, bio and photo"} onPress={() => router.push("/profile/edit")} />
        <InfoRow icon="mail" label="Email" value={user?.email ?? "Not set"} />
        <Row icon="lock" label="Password" hint="Change via an emailed link" onPress={changePassword} />
        <Row icon="sparkles" label="Your topics" hint="Choose what your Topics feed follows" onPress={() => router.push("/settings/topics" as never)} />
        <Row icon="give" label="Payment methods" hint="Saved cards for giving" onPress={() => router.push("/settings/payment-methods" as never)} />

        <SectionLabel>Notifications</SectionLabel>
        {notifSettings.map((s) => (
          <ToggleRow key={s.key} label={s.label} hint={s.hint} value={notif(s.key)} onValueChange={() => toggleNotif(s.key)} />
        ))}

        <SectionLabel>Appearance</SectionLabel>
        <View className="px-4 py-1">
          <ThemeToggle />
        </View>

        <SectionLabel>Legal</SectionLabel>
        <Row icon="document" label="Privacy Policy" onPress={() => open(`${WEBSITE}/privacy`)} />
        <Row icon="document" label="Terms of Service" onPress={() => open(`${WEBSITE}/terms`)} />
        <Row icon="shield" label="Child safety" onPress={() => open(`${WEBSITE}/child-safety`)} />
        <Row icon="mail" label="Contact support" hint={SUPPORT_EMAIL} onPress={() => open(`mailto:${SUPPORT_EMAIL}`)} />

        <SectionLabel>Privacy</SectionLabel>
        <Row icon="block" label="Blocked accounts" onPress={() => router.push("/settings/blocked" as never)} />
        <Row icon="download" label={exporting ? "Preparing export…" : "Export my data"} hint="Download a JSON copy of your data" onPress={doExport} />
        <Row icon="trash" label={deleting ? "Deleting…" : "Delete account"} hint="Permanently delete your account" danger onPress={doDelete} />

        <SectionLabel>About</SectionLabel>
        <InfoRow icon="info" label="App version" value={appVersion} />

        <View className="px-4 mt-8">
          <Pressable onPress={confirmSignOut} className="border border-border rounded-full py-3 items-center active:opacity-70" accessibilityRole="button" accessibilityLabel="Sign out">
            <Text className="font-semibold" style={{ color: colors.danger }}>Sign out</Text>
          </Pressable>
        </View>
      </ScrollView>

      {(exporting || deleting) ? (
        <View className="absolute inset-0 items-center justify-center" style={{ backgroundColor: "rgba(0,0,0,0.25)" }} pointerEvents="none">
          <ActivityIndicator color={colors.brand.bright} />
        </View>
      ) : null}
    </View>
  );
}
