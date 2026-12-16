/**
 * Payment methods — the donor's saved cards for reuse at donate time.
 *
 * Cards live on the donor's Stripe Customer (server-side). Adding a card opens
 * the native PaymentSheet in setup mode (via a SetupIntent); removing one
 * detaches it. This needs the live backend + the native app: on web, or without
 * a configured backend, the screen fails closed with an honest note.
 */
import { useCallback, useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView, ActivityIndicator, Alert, Platform } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { useThemeColors } from "@/theme/useTheme";
import { colors } from "@/theme/colors";
import { env } from "@/lib/env";
import { api } from "@/lib/api";
import { presentSetupSheet } from "@/features/give/payments";

type SavedCard = { id: string; brand: string; last4: string; expMonth: number | null; expYear: number | null };
type SetupResponse = { customerId: string; ephemeralKeySecret: string; setupIntentClientSecret: string };

const canUseCards = env.apiConfigured && Platform.OS !== "web";

function brandLabel(brand: string) {
  if (!brand || brand === "card") return "Card";
  return brand.charAt(0).toUpperCase() + brand.slice(1);
}

export default function PaymentMethods() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const [cards, setCards] = useState<SavedCard[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!canUseCards) {
      setCards([]);
      return;
    }
    try {
      setLoadError(false);
      setCards(await api.get<SavedCard[]>("/users/me/payment-methods"));
    } catch {
      setLoadError(true);
      setCards([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );
  useEffect(() => {
    load();
  }, [load]);

  const addCard = async () => {
    setBusy(true);
    try {
      const setup = await api.post<SetupResponse>("/users/me/payment-setup", {});
      const outcome = await presentSetupSheet({
        setupIntentClientSecret: setup.setupIntentClientSecret,
        customerId: setup.customerId,
        customerEphemeralKeySecret: setup.ephemeralKeySecret,
      });
      if (outcome === "succeeded") {
        await load();
      } else if (outcome === "failed") {
        Alert.alert("Couldn't add card", "Your card wasn't saved. Please try again.");
      }
    } catch {
      Alert.alert("Couldn't add card", "Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const removeCard = (card: SavedCard) =>
    Alert.alert("Remove card", `Remove the ${brandLabel(card.brand)} ending ${card.last4}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await api.del(`/users/me/payment-methods/${card.id}`);
            await load();
          } catch {
            Alert.alert("Couldn't remove card", "Please try again.");
          }
        },
      },
    ]);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12 gap-1">
        <Pressable
          hitSlop={8}
          className="w-9 h-9 items-center justify-center"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/settings" as never))}
        >
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="font-display text-2xl text-foreground">Payment methods</Text>
      </View>

      {!canUseCards ? (
        <View className="flex-1 items-center justify-center px-10 gap-3">
          <AppIcon name="give" size={44} color={tc.muted} />
          <Text className="text-foreground font-semibold text-base text-center">Saved cards need the app</Text>
          <Text className="text-muted text-center leading-5">
            Save a card and reuse it when you give — available in the mobile app once payments are live.
          </Text>
        </View>
      ) : cards === null ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand.DEFAULT} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
          {loadError ? (
            <Text className="text-muted text-center px-8 py-6 leading-5">
              We couldn't load your cards. Pull back and try again.
            </Text>
          ) : cards.length === 0 ? (
            <Text className="text-muted text-center px-8 py-8 leading-5">
              No saved cards yet. Add one to give faster next time.
            </Text>
          ) : (
            cards.map((card) => (
              <View key={card.id} className="flex-row items-center gap-4 px-4 py-3.5">
                <View
                  className="w-9 h-9 rounded-full items-center justify-center"
                  style={{ backgroundColor: tc.foreground + "0d" }}
                >
                  <AppIcon name="give" size={20} color={tc.foreground} />
                </View>
                <View className="flex-1">
                  <Text className="text-foreground text-base">
                    {brandLabel(card.brand)} •••• {card.last4}
                  </Text>
                  {card.expMonth && card.expYear ? (
                    <Text className="text-sm text-muted">
                      Expires {String(card.expMonth).padStart(2, "0")}/{String(card.expYear).slice(-2)}
                    </Text>
                  ) : null}
                </View>
                <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" onPress={() => removeCard(card)}>
                  <AppIcon name="trash" size={18} color={tc.muted} />
                </Pressable>
              </View>
            ))
          )}

          <View className="px-4 mt-6">
            <Pressable
              onPress={addCard}
              disabled={busy}
              className="border border-border rounded-full py-3 items-center active:opacity-70"
              style={{ opacity: busy ? 0.5 : 1 }}
            >
              {busy ? (
                <ActivityIndicator color={tc.foreground} />
              ) : (
                <Text className="font-semibold text-foreground">Add a card</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
