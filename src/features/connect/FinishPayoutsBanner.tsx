/**
 * Home-screen nudge for an approved charity owner who hasn't finished Stripe
 * payout setup. Approval unlocks taking money, but donations can't actually
 * reach the org until the owner completes Stripe onboarding — so when an owner
 * of an approved charity opens the app we surface a clear prompt that deep-links
 * to the org dashboard (where the "Finish setting up payouts" button lives).
 *
 * Renders nothing unless: there's a live backend, the viewer is signed in, they
 * OWN an approved charity, and that charity's payouts aren't ready yet. Quietly
 * renders nothing on any error. Dismissible for the session.
 */
import { useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { fetchMemberships } from "@/features/organisations/memberships";
import { fetchConnectStatus, isConnectReady } from "./onboarding";

export function FinishPayoutsBanner() {
  const tc = useThemeColors();
  const { user } = useAuth();
  const signedIn = !!user && user.id !== "guest";
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    if (!env.hasBackend || !signedIn) return;
    (async () => {
      try {
        const { charities } = await fetchMemberships();
        const ownsApproved = (charities ?? []).some((c) => c.role === "owner" && c.status === "approved");
        if (!ownsApproved) return;
        // Only nudge while payouts aren't ready yet. A null status (no charity
        // resolved / transient) is treated as "not ready" so we still prompt.
        const status = await fetchConnectStatus();
        if (active && !isConnectReady(status)) setShow(true);
      } catch {
        /* stay hidden on any error */
      }
    })();
    return () => {
      active = false;
    };
  }, [signedIn]);

  if (!show || dismissed) return null;

  return (
    <View className="mx-4 mt-3 rounded-2xl border border-border p-4" style={{ backgroundColor: colors.brand.bright + "14" }}>
      <View className="flex-row items-start gap-3">
        <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: colors.brand.bright + "22" }}>
          <AppIcon name="give" size={20} color={colors.brand.bright} filled />
        </View>
        <View className="flex-1 gap-1">
          <Text className="font-display text-lg text-foreground">You're approved 🎉</Text>
          <Text className="text-[14px] leading-5 text-muted">
            One more step before you can receive donations: finish setting up payouts with Stripe.
          </Text>
          <View className="flex-row items-center gap-3 mt-2">
            <Pressable
              accessibilityRole="button"
              className="rounded-full px-5 py-2.5"
              style={{ backgroundColor: colors.brand.bright }}
              onPress={() => router.push("/organisations/dashboard")}
            >
              <Text className="font-bold" style={{ color: colors.brand.deep }}>Finish setting up payouts</Text>
            </Pressable>
            <Pressable accessibilityRole="button" hitSlop={8} className="px-2 py-2.5" onPress={() => setDismissed(true)}>
              <Text className="font-semibold" style={{ color: tc.muted }}>Not now</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}
