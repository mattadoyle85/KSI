import { useState } from "react";
import { View, Text, TextInput, Alert } from "react-native";
import { Link } from "expo-router";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { GlassButton } from "@/components/GlassButton";
import { authErrorMessage } from "@/lib/authErrors";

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
      // Firebase owns the session; AuthProvider's listener does the rest.
      await firebaseAuth.email(email, password);
    } catch (e: any) {
      Alert.alert("Sign in failed", authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 justify-center items-center p-6 bg-background">
      <View className="w-full max-w-[440px] gap-4">
        <Text className="font-display text-4xl text-brand dark:text-gold-light">
          Welcome back
        </Text>
        <TextInput
          className="border border-border rounded-xl px-4 py-3 font-sans"
          placeholder="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          className="border border-border rounded-xl px-4 py-3 font-sans"
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        <GlassButton variant="primary" label="Sign in" busy={busy} onPress={onSubmit} />
        <Text className="text-center font-sans text-muted">
          New here?{" "}
          <Link href="/(auth)/register" className="text-accent font-medium">
            Create an account
          </Link>
        </Text>
      </View>
    </View>
  );
}
