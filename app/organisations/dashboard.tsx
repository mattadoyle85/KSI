import { useCallback, useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Alert, ActivityIndicator } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { money } from "@/lib/format";
import { api } from "@/lib/api";
import { env } from "@/lib/env";

type Balance = { balance: number; currency: string };
type PayoutMethod = { type: string; brand: string; last4: string; default: boolean };
type Withdrawal = { id: string; amount: number; currency: string; status: string; createdAt: string };

function StatusPill({ status }: { status: string }) {
  const color = status === "paid" ? colors.brand.bright : status === "rejected" ? colors.danger : colors.gold.DEFAULT;
  return (
    <View className="px-2.5 py-1 rounded-full" style={{ backgroundColor: color + "22" }}>
      <Text className="text-xs font-semibold capitalize" style={{ color }}>{status}</Text>
    </View>
  );
}

export default function OrgDashboard() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const [balance, setBalance] = useState<Balance>({ balance: 0, currency: "USD" });
  const [methods, setMethods] = useState<PayoutMethod[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(env.hasBackend);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!env.hasBackend) {
      setLoading(false);
      return;
    }
    Promise.all([
      api.get<Balance>("/withdrawals/balance").catch(() => ({ balance: 0, currency: "USD" })),
      api.get<PayoutMethod[]>("/payouts/methods").catch(() => []),
      api.get<Withdrawal[]>("/withdrawals").catch(() => []),
    ]).then(([b, m, w]) => {
      setBalance(b);
      setMethods(m);
      setWithdrawals(w);
      setLoading(false);
    });
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const requestPayout = async () => {
    const amt = parseFloat(amount) || balance.balance;
    if (amt <= 0 || amt > balance.balance) {
      Alert.alert("Enter a valid amount", `You can withdraw up to ${money(balance.balance, balance.currency, { cents: true })}.`);
      return;
    }
    setBusy(true);
    try {
      await api.post("/withdrawals/request", { amountCents: Math.round(amt * 100) });
      setAmount("");
      load();
      Alert.alert("Payout requested", "An admin reviews each payout before it's sent.");
    } catch {
      Alert.alert("Couldn't request payout", "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-3 h-12 gap-2">
        <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}>
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">Your organisation</Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center"><ActivityIndicator color={colors.brand.bright} /></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 16 }} showsVerticalScrollIndicator={false}>
          {/* Balance */}
          <View className="bg-foreground/5 border border-border rounded-2xl p-5 gap-1">
            <Text className="text-sm text-muted">Available to withdraw</Text>
            <Text className="font-display text-4xl text-money">{money(balance.balance, balance.currency, { cents: true })}</Text>
          </View>

          {/* Payout method */}
          <View className="gap-2">
            <Text className="font-semibold text-foreground">Payout method</Text>
            {methods.length > 0 ? (
              methods.map((m, idx) => (
                <View key={idx} className="flex-row items-center gap-3 bg-foreground/5 border border-border rounded-2xl p-4">
                  <AppIcon name="give" size={22} color={colors.brand.bright} />
                  <Text className="flex-1 text-foreground font-semibold">{m.brand} ••{m.last4}</Text>
                  {m.default ? <Text className="text-xs text-muted">Default</Text> : null}
                </View>
              ))
            ) : (
              <Pressable
                className="flex-row items-center gap-3 bg-foreground/5 border border-border rounded-2xl p-4"
                onPress={async () => {
                  try { const r = await api.post<{ url: string }>("/stripe-connect"); Alert.alert("Connect payouts", "Stripe onboarding would open here."); load(); } catch { Alert.alert("Couldn't start", "Please try again."); }
                }}
              >
                <AppIcon name="give" size={22} color={colors.brand.bright} />
                <Text className="flex-1 text-foreground font-semibold">Connect a bank for payouts</Text>
                <AppIcon name="chevron" size={18} color={tc.muted} />
              </Pressable>
            )}
          </View>

          {/* Request payout */}
          <View className="gap-2">
            <Text className="font-semibold text-foreground">Request a payout</Text>
            <View className="flex-row items-center gap-3">
              <View className="flex-1 flex-row items-center bg-foreground/5 border border-border rounded-2xl px-4 h-14">
                <Text className="text-2xl font-display text-money">$</Text>
                <TextInput
                  className="flex-1 ml-1 text-xl text-foreground font-semibold"
                  keyboardType="decimal-pad"
                  placeholder={balance.balance.toFixed(2)}
                  placeholderTextColor={tc.muted}
                  value={amount}
                  onChangeText={setAmount}
                />
              </View>
              <Pressable
                className="rounded-full px-6 py-3.5"
                style={{ backgroundColor: balance.balance > 0 && !busy ? colors.gold.DEFAULT : "rgba(224,182,58,0.4)" }}
                disabled={balance.balance <= 0 || busy}
                onPress={requestPayout}
              >
                <Text className="font-bold" style={{ color: colors.brand.deep }}>{busy ? "…" : "Withdraw"}</Text>
              </Pressable>
            </View>
          </View>

          {/* History */}
          <View className="gap-2">
            <Text className="font-semibold text-foreground">Payout history</Text>
            {withdrawals.length === 0 ? (
              <Text className="text-muted">No payouts yet.</Text>
            ) : (
              withdrawals.map((w) => (
                <View key={w.id} className="flex-row items-center justify-between py-3 border-b border-border">
                  <View>
                    <Text className="font-semibold text-foreground">{money(w.amount, w.currency, { cents: true })}</Text>
                    <Text className="text-xs text-muted">{new Date(w.createdAt).toLocaleDateString()}</Text>
                  </View>
                  <StatusPill status={w.status} />
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
