import { useCallback, useRef, useState } from "react";
import { View, Text, Pressable, ScrollView, Linking } from "react-native";
import { KsIcon } from "@/components/KsLogo";
import { router, useFocusEffect } from "expo-router";
import { FontAwesome } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { appleOffered, appleReady, googleReady } from "@/lib/providers";
import { authErrorMessage, isAuthCancelled } from "@/lib/authErrors";
import { notify } from "@/lib/notify";
import { colors } from "@/theme/colors";
import { AuthButton } from "@/components/AuthButton";
import { AuthBackdrop } from "@/components/AuthBackdrop";
import { IntroVideoCard } from "@/components/IntroVideoCard";

// Full terms & privacy live on the marketing site. TODO: swap for the real
// Terms/Privacy page URL once confirmed.
const LEGAL_URL = "https://mattadoyle85.github.io/KSI/";

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { continueAsGuest } = useAuth();

  // Which provider is mid sign-in. The ref stops a second tap landing before the
  // buttons have re-rendered as disabled.
  const [busy, setBusy] = useState<"google" | "apple" | null>(null);
  const inFlight = useRef(false);
  // Someone can move on (log in, guest) while the Google window is still open.
  const onScreen = useRef(false);
  useFocusEffect(
    useCallback(() => {
      onScreen.current = true;
      return () => {
        onScreen.current = false;
      };
    }, [])
  );

  const run = async (provider: "google" | "apple", signIn: typeof firebaseAuth.google | typeof firebaseAuth.apple) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(provider);
    try {
      const result = await signIn();
      if (result === "signed-in") return;
      // If they've already left this screen, that counts as backing out.
      if (!onScreen.current) firebaseAuth.dropPendingSignIn();
      else if (result === "needs-code") router.push("/(auth)/code");
      // The login screen explains, and fills in the email.
      else router.push("/(auth)/login");
    } catch (e) {
      if (!isAuthCancelled(e)) {
        notify(provider === "google" ? "Google sign-in failed" : "Apple sign-in failed", authErrorMessage(e, "provider"));
      }
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  // Until a provider is switched on, offer a clear "coming soon" rather than a
  // failed popup.
  const onGoogle = () => {
    if (!googleReady) {
      notify("Coming soon", "Google sign-in isn't switched on yet. Use email, or explore as a guest.");
      return;
    }
    void run("google", firebaseAuth.google);
  };
  const onApple = () => {
    if (!appleReady) {
      notify("Coming soon", "Apple sign-in isn't switched on yet. Use email, or explore as a guest.");
      return;
    }
    void run("apple", firebaseAuth.apple);
  };

  return (
    <View style={{ flex: 1 }}>
      <AuthBackdrop />
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 20,
          paddingHorizontal: 24,
          flexGrow: 1,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 400, flex: 1 }}>
          {/* small top gap — keep the logo high on the page */}
          <View style={{ height: 8 }} />

          {/* Logo + tagline, centred */}
          <View className="items-center" style={{ gap: 14 }}>
            <View className="items-center" style={{ gap: 14 }}>
              <KsIcon height={32} color={colors.warm.periwinkle} />
            </View>
            <Text className="font-display text-5xl leading-[52px] text-center" style={{ color: colors.warm.periwinkle }}>
              Where hope streams live.
            </Text>
            <Text className="text-center text-base px-2" style={{ color: colors.warm.muted }}>
              Watch verified ministries at work around the world, and give while it happens.
            </Text>
          </View>

          {/* Intro video */}
          <View style={{ marginTop: 16 }}>
            <IntroVideoCard />
          </View>

          {/* space between the video and the action buttons */}
          <View style={{ flex: 1, minHeight: 16 }} />

          {/* Buttons */}
          <View style={{ gap: 12 }}>
            <AuthButton variant="primary" label="Log in" onPress={() => router.push("/(auth)/login")} />
            <AuthButton variant="blue" label="Create account" onPress={() => router.push("/(auth)/register")} />
            <AuthButton
              variant="glass"
              label="Continue with Google"
              icon={<FontAwesome name="google" size={18} color={colors.warm.cream} />}
              busy={busy === "google"}
              disabled={busy === "apple"}
              onPress={onGoogle}
            />
            {appleOffered ? (
              <AuthButton
                variant="glass"
                label="Continue with Apple"
                icon={<FontAwesome name="apple" size={20} color={colors.warm.cream} />}
                busy={busy === "apple"}
                disabled={busy === "google"}
                onPress={onApple}
              />
            ) : null}

            <Pressable className="items-center py-3" onPress={continueAsGuest}>
              <Text style={{ color: colors.warm.blue, fontWeight: "600" }}>Explore as guest</Text>
            </Pressable>
          </View>

          {/* push legal to the bottom */}
          <View style={{ flex: 1, minHeight: 24 }} />

          {/* Legal — compact; full terms live on the website. */}
          <View className="flex-row items-center justify-center gap-2">
            <Text className="text-xs" style={{ color: colors.warm.muted }}>13+</Text>
            <Text style={{ color: colors.warm.muted }}>·</Text>
            <Pressable onPress={() => Linking.openURL(LEGAL_URL)}>
              <Text className="text-xs underline" style={{ color: colors.warm.muted }}>Terms &amp; Privacy</Text>
            </Pressable>
          </View>

          <View className="flex-row items-center justify-center gap-2 mt-3">
            <Text className="font-semibold text-sm" style={{ color: colors.warm.blue }}>What is KSI?</Text>
            <Text style={{ color: colors.warm.muted }}>·</Text>
            <Pressable onPress={() => router.push("/organisations")}>
              <Text className="font-semibold text-sm" style={{ color: colors.warm.blue }}>Representing a charity?</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
