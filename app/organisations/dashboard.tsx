import { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView, TextInput, Alert, ActivityIndicator, Platform } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { money } from "@/lib/format";
import { api, ApiError } from "@/lib/api";
import { env } from "@/lib/env";
import {
  fetchConnectStatus,
  isConnectReady,
  onboardingErrorMessage,
  startOnboarding,
  type ConnectStatus,
} from "@/features/connect/onboarding";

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

// Shown on the page rather than in an Alert, which does nothing on web.
const LINK_EXPIRED = "That Stripe link expired. Tap above to get a new one.";
const STATUS_FAILED = "Couldn't check your payout status with Stripe. Please try again in a moment.";
const DEMO_NOTICE = "This is a demo. In the live app, this opens Stripe to verify your organisation and bank account.";

const is403 = (e: unknown) => e instanceof ApiError && e.status === 403;

export default function OrgDashboard() {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const [balance, setBalance] = useState<Balance>({ balance: 0, currency: "USD" });
  const [methods, setMethods] = useState<PayoutMethod[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(env.hasBackend);
  const [busy, setBusy] = useState(false);
  const { connect } = useLocalSearchParams<{ connect?: string }>();
  const [status, setStatus] = useState<ConnectStatus | null>(null);
  const [statusFailed, setStatusFailed] = useState(false);
  // A member (not the owner) manages content only — the money path is the
  // owner's. The owner-only routes 403 for them; we show a clean content view
  // instead of the payout UI, and never surface those 403s as errors.
  const [isMember, setIsMember] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [notice, setNotice] = useState<string | null>(connect === "expired" ? LINK_EXPIRED : null);

  const load = useCallback(() => {
    if (!env.hasBackend) {
      setLoading(false);
      return Promise.resolve();
    }
    // The owner-only money routes 403 for a member; note that and fall back to
    // an empty value so the rest of the load still settles.
    let denied = false;
    const ownerOnly = <T,>(p: Promise<T>, fallback: T): Promise<T> =>
      p.catch((e) => {
        if (is403(e)) denied = true;
        return fallback;
      });
    return Promise.all([
      ownerOnly(api.get<Balance>("/withdrawals/balance"), { balance: 0, currency: "USD" }),
      ownerOnly(api.get<PayoutMethod[]>("/payouts/methods"), []),
      ownerOnly(api.get<Withdrawal[]>("/withdrawals"), []),
      // Status reads for owner AND member, so it won't 403 for a member; it's
      // only how we learn the role when the backend reports one.
      fetchConnectStatus().then((s) => ({ s, failed: false }), () => ({ s: null, failed: true })),
    ]).then(([b, m, w, { s, failed }]) => {
      const member = s?.role === "member" || denied;
      setIsMember(member);
      setBalance(b);
      setMethods(m);
      setWithdrawals(w);
      setStatus(s);
      // A member's money routes are meant to 403 — that isn't a Stripe outage,
      // so don't show them the status-failed error.
      setStatusFailed(member ? false : failed);
      setLoading(false);
    });
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Pressing Back on Stripe's page can restore this one from the browser's
  // cache without reloading it, so check the status again.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) load(); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [load]);

  const connectPayouts = async () => {
    setConnecting(true);
    setNotice(null);
    try {
      const result = await startOnboarding();
      if (result === "demo") setNotice(DEMO_NOTICE);
      if (result === "expired") setNotice(LINK_EXPIRED);
      if (result === "returned" || result === "expired") await load();
    } catch (e) {
      setNotice(onboardingErrorMessage(e));
    } finally {
      setConnecting(false);
    }
  };

  const payoutsReady = isConnectReady(status);
  // A bank can be on file while Stripe still needs something else.
  const needsConnect = status ? !payoutsReady : methods.length === 0;
  const connectLabel = status?.onboarded
    ? "Review your details with Stripe"
    : status?.accountId
      ? "Finish setting up payouts"
      : "Connect a bank for payouts";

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
      ) : isMember ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 16 }} showsVerticalScrollIndicator={false}>
          <View className="bg-foreground/5 border border-border rounded-2xl p-5 gap-3">
            <View className="w-11 h-11 rounded-full items-center justify-center" style={{ backgroundColor: "rgba(52,211,153,0.12)" }}>
              <AppIcon name="create" size={22} color={colors.brand.bright} />
            </View>
            <Text className="font-display text-2xl text-foreground">You help run this organisation</Text>
            <Text className="text-[15px] leading-6 text-muted">
              You're a member, so you manage its content — write campaigns, post updates from the field and go
              live. Donations, bank details and payouts are handled by the organisation's owner.
            </Text>
          </View>

          <View className="gap-2">
            <Text className="font-semibold text-foreground">What you can do</Text>
            <Text className="text-[15px] leading-6 text-muted">
              Create posts, campaigns and live streams from the{" "}
              <Text className="text-foreground font-semibold">+</Text> button. They appear on the organisation's
              page once reviewed.
            </Text>
            <Pressable
              accessibilityRole="button"
              className="self-start rounded-full px-7 py-3.5 mt-1"
              style={{ backgroundColor: colors.brand.bright }}
              onPress={() => router.replace("/(tabs)")}
            >
              <Text className="font-bold" style={{ color: colors.brand.deep }}>Back to the app</Text>
            </Pressable>
          </View>

          <Text className="text-sm leading-5 text-muted">
            Need to manage payouts or bank details? Ask the organisation's owner — they set those up.
          </Text>
        </ScrollView>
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
            {methods.map((m, idx) => (
              <View key={idx} className="flex-row items-center gap-3 bg-foreground/5 border border-border rounded-2xl p-4">
                <AppIcon name="give" size={22} color={colors.brand.bright} />
                <Text className="flex-1 text-foreground font-semibold">{m.brand} ••{m.last4}</Text>
                {m.default ? <Text className="text-xs text-muted">Default</Text> : null}
              </View>
            ))}
            {needsConnect ? (
              <Pressable
                accessibilityRole="button"
                className="flex-row items-center gap-3 bg-foreground/5 border border-border rounded-2xl p-4"
                disabled={connecting}
                onPress={connectPayouts}
              >
                <AppIcon name="give" size={22} color={colors.brand.bright} />
                <Text className="flex-1 text-foreground font-semibold">{connectLabel}</Text>
                {connecting ? <ActivityIndicator color={colors.brand.bright} /> : <AppIcon name="chevron" size={18} color={tc.muted} />}
              </Pressable>
            ) : null}
            {notice ? (
              <Text accessibilityRole="alert" className="text-sm leading-5 text-foreground">{notice}</Text>
            ) : statusFailed ? (
              <Text accessibilityRole="alert" className="text-sm leading-5 text-foreground">{STATUS_FAILED}</Text>
            ) : payoutsReady ? (
              <Text className="text-sm leading-5 text-foreground">Payouts are ready. Stripe has verified your organisation.</Text>
            ) : status?.onboarded ? (
              <Text className="text-sm leading-5 text-muted">Stripe is still checking your details. Review them to see if anything is missing.</Text>
            ) : status?.accountId ? (
              <Text className="text-sm leading-5 text-muted">Stripe still needs some details before you can receive donations.</Text>
            ) : null}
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
                  keyboardAppearance={scheme}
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
