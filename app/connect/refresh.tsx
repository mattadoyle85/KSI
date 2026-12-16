import { useState } from "react";
import { router } from "expo-router";
import { useAuth } from "@/lib/auth";
import { ConnectPage, ConnectButton, isMobileWeb, openInApp } from "@/features/connect/ConnectPage";
import { APP_DASHBOARD_EXPIRED_LINK, onboardingErrorMessage, startOnboarding } from "@/features/connect/onboarding";

/**
 * Where Stripe sends people whose account link expired or was already used.
 * Links are single-use, so continuing means asking the server for a new one.
 */
export default function ConnectRefresh() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const restart = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await startOnboarding();
      if (result === "returned") router.replace("/organisations/dashboard");
      else if (result === "expired") setError("That link expired too. Please try again.");
      else if (result === "demo") setError("Stripe setup isn't available in this demo.");
    } catch (e) {
      setError(onboardingErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConnectPage
      title="This link has expired"
      body={
        user
          ? "Stripe setup links work once and only for a short time. Get a new one to carry on where you left off."
          : isMobileWeb
            ? "Go back to the KSI app and start again to get a new link. Stripe keeps what you've entered."
            : "Sign in to KSI, then open your organisation to get a new link. Stripe keeps what you've entered."
      }
      error={error}
    >
      {user ? <ConnectButton label="Continue with Stripe" busy={busy} onPress={restart} /> : null}
      {isMobileWeb ? <ConnectButton label="Back to the KSI app" secondary={!!user} onPress={() => openInApp(APP_DASHBOARD_EXPIRED_LINK)} /> : null}
      {user ? null : <ConnectButton label="Sign in on the web" secondary={isMobileWeb} onPress={() => router.replace("/")} />}
    </ConnectPage>
  );
}
