/**
 * Second sign-in step: the 6-digit code from an authenticator app. Reached from
 * login or Google / Apple when Firebase asks for it (admins set it up in the
 * admin console). Leaving here without finishing starts the sign-in over.
 */
import { useCallback, useRef, useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { Redirect, router, useFocusEffect } from "expo-router";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { CODE_LENGTH, cleanCode, mustStartAgain } from "@/lib/firebaseSecondStep";
import { AuthButton } from "@/components/AuthButton";
import { AuthBackdrop } from "@/components/AuthBackdrop";
import { GOOGLE_LINK_FAILED, authErrorCode, authErrorMessage } from "@/lib/authErrors";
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

const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(auth)/login"));

export default function SecondStep() {
  // Nothing to finish after a page reload or a direct link: the sign-in was only
  // held in memory.
  const [waiting] = useState(() => firebaseAuth.secondStepPending());
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  // Stops a second tap landing before the button has re-rendered as disabled.
  const inFlight = useRef(false);

  useFocusEffect(useCallback(() => () => firebaseAuth.dropPendingSignIn(), []));

  if (!waiting) return <Redirect href="/(auth)/login" />;

  const onSubmit = async () => {
    if (inFlight.current || ended) return;
    setMsg(null);
    if (code.length !== CODE_LENGTH) {
      setMsg("Enter the 6-digit code from your authenticator app.");
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      const result = await firebaseAuth.finishWithCode(code);
      if (result === "link-failed") notify(GOOGLE_LINK_FAILED.title, GOOGLE_LINK_FAILED.message);
    } catch (e) {
      setMsg(authErrorMessage(e));
      setCode("");
      if (mustStartAgain(authErrorCode(e))) setEnded(true);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <AuthBackdrop />
      <View className="flex-1 justify-center items-center p-6">
        <View className="w-full max-w-[440px] gap-4">
          <Text className="font-display text-4xl" style={{ color: colors.warm.periwinkle }}>
            Enter your code
          </Text>
          {ended ? null : (
            <Text className="text-base" style={{ color: colors.warm.cream }}>
              Open your authenticator app and type the 6-digit code it shows for KSI.
            </Text>
          )}
          {ended ? null : (
            <TextInput
              style={inputStyle}
              placeholder="6-digit code"
              placeholderTextColor={PLACEHOLDER}
              accessibilityLabel="6-digit code"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              autoFocus
              value={code}
              onChangeText={(t) => setCode(cleanCode(t))}
              onSubmitEditing={onSubmit}
            />
          )}
          {ended ? (
            <AuthButton variant="primary" label="Start again" onPress={goBack} />
          ) : (
            <AuthButton variant="primary" label="Continue" busy={busy} onPress={onSubmit} />
          )}
          {msg ? (
            <Text className="text-center text-sm" style={{ color: "#fca5a5" }}>
              {msg}
            </Text>
          ) : null}
          {ended ? null : (
            <Pressable accessibilityRole="button" className="items-center py-3" disabled={busy} onPress={goBack}>
              <Text style={{ color: colors.warm.blue, fontWeight: "600" }}>Use a different account</Text>
            </Pressable>
          )}
          <Text className="text-center" style={{ color: colors.warm.muted }}>
            Lost your phone? Ask another KSI admin to reset it.
          </Text>
        </View>
      </View>
    </View>
  );
}
