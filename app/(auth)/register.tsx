import { useState } from "react";
import { View, Text, TextInput, Alert } from "react-native";
import { Link } from "expo-router";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";
import { GlassButton } from "@/components/GlassButton";
import { authErrorMessage } from "@/lib/authErrors";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    if (!env.firebaseEnabled) {
      Alert.alert(
        "Accounts aren't available here",
        "This is the sample demo. Tap “Explore as guest” to look around, or use the full app to create an account."
      );
      return;
    }
    if (!email.trim()) {
      Alert.alert("Email required", "Enter your email address.");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Weak password", "Use at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      // Firebase owns the session; AuthProvider's listener flips to the tabs.
      await firebaseAuth.register(email, password);
    } catch (e: any) {
      Alert.alert("Could not create account", authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 justify-center items-center p-6 bg-background">
      <View className="w-full max-w-[440px] gap-4">
        <Text className="font-display text-4xl text-brand dark:text-gold-light">
          Create account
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
        <GlassButton variant="primary" label="Create account" busy={busy} onPress={onSubmit} />
        <Text className="text-center font-sans text-muted">
          Already have an account?{" "}
          <Link href="/(auth)/login" className="text-accent font-medium">
            Sign in
          </Link>
        </Text>
      </View>
    </View>
  );
}
