import { useState } from "react";
import { View, Text, TextInput, Pressable, Alert } from "react-native";
import { Link } from "expo-router";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { firebaseAuth } from "@/lib/firebaseAuth";

export default function Register() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async () => {
    if (password.length < 6) {
      Alert.alert("Weak password", "Use at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      if (env.firebaseEnabled) {
        await firebaseAuth.register(email, password);
      } else {
        const { token } = await api.post<{ token: string }>(
          "/auth/register",
          { email, password }
        );
        await signIn(token);
      }
    } catch (e: any) {
      Alert.alert("Could not create account", String(e?.message ?? "Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 justify-center gap-4 p-6 bg-background">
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
      <Pressable
        className="bg-brand rounded-xl py-4 items-center active:opacity-80"
        disabled={busy}
        onPress={onSubmit}
      >
        <Text className="text-white font-semibold text-base">
          {busy ? "…" : "Create account"}
        </Text>
      </Pressable>
      <Text className="text-center font-sans text-muted">
        Already have an account?{" "}
        <Link href="/(auth)/login" className="text-accent font-medium">
          Sign in
        </Link>
      </Text>
    </View>
  );
}
