import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert } from "react-native";
import { Link } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";

export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    setBusy(true);
    try {
      if (env.firebaseEnabled) {
        // Firebase owns the session; AuthProvider's listener does the rest.
        await firebaseAuth.email(email, password);
      } else {
        // Backend-token mode: exchange credentials for a session token.
        const { token } = await api.post<{ token: string }>(
          "/auth/login",
          { email, password }
        );
        await signIn(token);
      }
    } catch {
      Alert.alert("Sign in failed", "Check your details and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 justify-center gap-4 p-6 bg-background">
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
      <Pressable
        className="bg-brand rounded-xl py-4 items-center active:opacity-80"
        disabled={busy}
        onPress={onSubmit}
      >
        <Text className="text-white font-semibold text-base">
          {busy ? "…" : "Sign in"}
        </Text>
      </Pressable>
      <Text className="text-center font-sans text-muted">
        New here?{" "}
        <Link href="/(auth)/register" className="text-accent font-medium">
          Create an account
        </Link>
      </Text>
      {/* TODO: Google + Apple sign-in buttons (packages already in deps). */}
    </View>
  );
}
