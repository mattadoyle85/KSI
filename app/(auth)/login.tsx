import { useCallback, useRef, useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { Link, router, useFocusEffect } from "expo-router";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { AuthButton } from "@/components/AuthButton";
import { AuthBackdrop } from "@/components/AuthBackdrop";
import { GOOGLE_LINK_FAILED, authErrorCode, authErrorMessage } from "@/lib/authErrors";
import { sameEmail } from "@/lib/firebasePendingLink";
import { notify } from "@/lib/notify";
import { colors } from "@/theme/colors";

const inputStyle = {
  backgroundColor: colors.warm.surface,
  borderWidth: 1,
  borderColor: colors.warm.line,
  borderRadius: 12,
  paddingHorizontal: 16,
  paddingVertical: 14,
  color: colors.warm.cream,
  fontSize: 15,
} as const;
const PLACEHOLDER = colors.warm.muted;

const RESET_ERRORS_SHOWN = new Set([
  "auth/invalid-email",
  "auth/missing-email",
  "auth/network-request-failed",
  "auth/operation-not-allowed",
]);

export default function Login() {
  // Set when they arrive from "Continue with Google" but the email already has an
  // account: signing in here connects the two.
  const [googleEmail, setGoogleEmail] = useState(() => firebaseAuth.pendingGoogleEmail());
  const [email, setEmail] = useState(googleEmail ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"signin" | "reset" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // Stops a second tap landing before the buttons have re-rendered as disabled.
  const inFlight = useRef(false);
  const onScreen = useRef(false);

  // Leaving this screen without signing in means they've backed out, unless
  // they're going on to the code step.
  useFocusEffect(
    useCallback(() => {
      onScreen.current = true;
      return () => {
        onScreen.current = false;
        firebaseAuth.leaveLogin();
        setPassword("");
        setGoogleEmail(null);
      };
    }, [])
  );

  const run = async (kind: "signin" | "reset", action: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    try {
      await action();
    } catch (e) {
      setMsg(authErrorMessage(e));
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const onSubmit = () => {
    setMsg(null);
    setInfo(null);
    if (!env.firebaseEnabled) {
      setMsg("Sign-in isn’t available in this demo build. Tap “Explore as guest” instead.");
      return;
    }
    if (!email.trim() || !password) {
      setMsg("Enter both your email and password.");
      return;
    }
    void run("signin", async () => {
      const result = await firebaseAuth.email(email, password);
      if (result === "needs-code") {
        // If they've already left this screen, that counts as backing out.
        if (onScreen.current) router.push("/(auth)/code");
        else firebaseAuth.dropPendingSignIn();
      }
      // They're signed in and this screen is on its way out, so use a popup.
      if (result === "link-failed") notify(GOOGLE_LINK_FAILED.title, GOOGLE_LINK_FAILED.message);
    });
  };

  const onForgot = () => {
    setMsg(null);
    setInfo(null);
    if (!env.firebaseEnabled) {
      setMsg("Password resets aren’t available in this demo build. Tap “Explore as guest” instead.");
      return;
    }
    const to = email.trim();
    if (!to) {
      setMsg("Enter your email address first, then tap “Forgot password?”.");
      return;
    }
    void run("reset", async () => {
      try {
        await firebaseAuth.resetPassword(to);
      } catch (e) {
        // Don't reveal whether an email has an account: only show problems that
        // have nothing to do with the account itself.
        if (RESET_ERRORS_SHOWN.has(authErrorCode(e))) throw e;
      }
      setInfo(`If ${to} has an account, we’ve sent a link to set a new password. Check your spam folder too.`);
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <AuthBackdrop />
      <View className="flex-1 justify-center items-center p-6">
        <View className="w-full max-w-[440px] gap-4">
          <Text className="font-display text-4xl" style={{ color: colors.warm.periwinkle }}>
            Welcome back
          </Text>
          {sameEmail(email, googleEmail) ? (
            <Text className="text-base" style={{ color: colors.warm.cream }}>
              You already have an account with this email. Sign in with your password and we’ll connect Google to it.
            </Text>
          ) : null}
          <TextInput
            style={inputStyle}
            placeholder="Email"
            placeholderTextColor={PLACEHOLDER}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            keyboardAppearance="dark"
          />
          <TextInput
            style={inputStyle}
            placeholder="Password"
            placeholderTextColor={PLACEHOLDER}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            keyboardAppearance="dark"
          />
          <AuthButton variant="primary" label="Sign in" busy={busy === "signin"} disabled={busy === "reset"} onPress={onSubmit} />
          <Pressable
            accessibilityRole="button"
            className="items-center py-3"
            disabled={busy !== null}
            onPress={onForgot}
          >
            <Text style={{ color: colors.warm.blue, fontWeight: "600" }}>
              {busy === "reset" ? "…" : "Forgot password?"}
            </Text>
          </Pressable>
          {msg ? (
            <Text className="text-center text-sm" style={{ color: "#fca5a5" }}>
              {msg}
            </Text>
          ) : null}
          {info ? (
            <Text className="text-center text-sm" style={{ color: colors.warm.cream }}>
              {info}
            </Text>
          ) : null}
          <Text className="text-center" style={{ color: colors.warm.muted }}>
            New here?{" "}
            <Link href="/(auth)/register" style={{ color: colors.warm.blue, fontWeight: "600" }}>
              Create an account
            </Link>
          </Text>
        </View>
      </View>
    </View>
  );
}
