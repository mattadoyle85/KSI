import { useCallback, useEffect, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme/colors";
import { ConnectPage, ConnectButton, isMobileWeb, openInApp } from "@/features/connect/ConnectPage";
import { APP_DASHBOARD_LINK, fetchConnectStatus, isConnectReady, type ConnectStatus } from "@/features/connect/onboarding";

/**
 * Where Stripe sends people when they finish onboarding or leave it early, so
 * arriving here doesn't mean it is complete: the status has to be checked.
 */
export default function ConnectReturn() {
  const { user } = useAuth();
  const [status, setStatus] = useState<ConnectStatus | null>(null);
  const [checking, setChecking] = useState(!!user);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(() => {
    setChecking(true);
    setError(null);
    fetchConnectStatus()
      .then(setStatus)
      .catch(() => setError("Couldn't check your payout status. Please try again."))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => { if (user) check(); }, [user, check]);

  const backToApp = isMobileWeb ? (
    <ConnectButton label="Back to the KSI app" secondary={!!user} onPress={() => openInApp(APP_DASHBOARD_LINK)} />
  ) : null;

  // The in-app browser on a phone usually isn't signed in to the website.
  if (!user) {
    return (
      <ConnectPage
        title="Back from Stripe"
        body={isMobileWeb ? "Go back to the KSI app to see your payout status." : "Sign in to KSI to see your payout status."}
      >
        {backToApp}
        <ConnectButton label="Sign in on the web" secondary={isMobileWeb} onPress={() => router.replace("/")} />
      </ConnectPage>
    );
  }

  if (checking) {
    return <View className="flex-1 bg-background items-center justify-center"><ActivityIndicator color={colors.brand.bright} /></View>;
  }

  const [title, body] = error || !status
    ? ["Back from Stripe", "Open your organisation to see your payout status."]
    : isConnectReady(status)
      ? ["Payouts are ready", "Stripe has verified your organisation. You can now receive donations and withdraw them."]
      : status.onboarded
        ? ["Details submitted", "Stripe is checking your details. Your organisation page shows when payouts are ready."]
        : ["Setup isn't finished", "Stripe still needs some details. You can continue from your organisation page."];

  return (
    <ConnectPage title={title} body={body} error={error}>
      {error ? <ConnectButton label="Check again" onPress={check} /> : null}
      <ConnectButton label="Go to your organisation" secondary={!!error} onPress={() => router.replace("/organisations/dashboard")} />
      {backToApp}
    </ConnectPage>
  );
}
