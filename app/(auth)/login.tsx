import { useState } from "react";
import { View, Text, TextInput, Alert } from "react-native";
import { Link } from "expo-router";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { GlassButton } from "@/components/GlassButton";
import { AuthBackdrop } from "@/components/AuthBackdrop";
import { authErrorMessage } from "@/lib/authErrors";
import { colors } from "@/theme/colors";

const inputStyle = {
  backgroundColor: "rgba(255,255,255,0.1)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.22)",
  borderRadius: 14,
  paddingHorizontal: 16,
  paddingVertical: 14,
  color: "#ffffff",
  fontSize: 15,
} as const;
const PLACEHOLDER = "rgba(255,255,255,0.55)";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    if (!env.firebaseEnabled) {
      Alert.alert(
        "Sign-in isn't available here",
        "This is the sample demo. Tap “Explore as guest” to look around, or use the full app to sign in."
      );
      return;
    }
    if (!email.trim() || !password) {
      Alert.alert("Enter your details", "Both email and password are required.");
      return;
    }
    setBusy(true);
    try {
      await firebaseAuth.email(email, password);
    } catch (e: any) {
      Alert.alert("Sign in failed", authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <AuthBackdrop />
      <View className="flex-1 justify-center items-center p-6">
        <View className="w-full max-w-[440px] gap-4">
          <Text className="font-display text-4xl" style={{ color: colors.gold.light }}>
            Welcome back
          </Text>
          <TextInput
            style={inputStyle}
            placeholder="Email"
            placeholderTextColor={PLACEHOLDER}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={inputStyle}
            placeholder="Password"
            placeholderTextColor={PLACEHOLDER}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <GlassButton variant="primary" label="Sign in" busy={busy} onPress={onSubmit} />
          <Text className="text-center" style={{ color: "rgba(255,255,255,0.72)" }}>
            New here?{" "}
            <Link href="/(auth)/register" style={{ color: colors.brand.bright, fontWeight: "600" }}>
              Create an account
            </Link>
          </Text>
        </View>
      </View>
    </View>
  );
}
