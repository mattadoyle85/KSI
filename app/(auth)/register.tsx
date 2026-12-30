import { useState } from "react";
import { View, Text, TextInput, KeyboardAvoidingView, ScrollView, Platform } from "react-native";
import { Link } from "expo-router";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { AuthButton } from "@/components/AuthButton";
import { AuthBackdrop } from "@/components/AuthBackdrop";
import { authErrorMessage } from "@/lib/authErrors";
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

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const onSubmit = async () => {
    setMsg(null);
    if (!env.firebaseEnabled) {
      setMsg("Account creation isn’t available in this demo build. Tap “Explore as guest” instead.");
      return;
    }
    if (!email.trim()) {
      setMsg("Enter your email address.");
      return;
    }
    if (password.length < 6) {
      setMsg("Use a password of at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      await firebaseAuth.register(email, password);
    } catch (e: any) {
      setMsg(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <AuthBackdrop />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="w-full max-w-[440px] gap-4">
          <Text className="font-display text-4xl" style={{ color: colors.warm.periwinkle }}>
            Create account
          </Text>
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
          <AuthButton variant="primary" label="Create account" busy={busy} onPress={onSubmit} />
          {msg ? (
            <Text className="text-center text-sm" style={{ color: "#fca5a5" }}>
              {msg}
            </Text>
          ) : null}
          <Text className="text-center" style={{ color: colors.warm.muted }}>
            Already have an account?{" "}
            <Link href="/(auth)/login" style={{ color: colors.warm.blue, fontWeight: "600" }}>
              Sign in
            </Link>
          </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
