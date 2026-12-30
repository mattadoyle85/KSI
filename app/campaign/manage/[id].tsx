/**
 * Manage a campaign — a campaign admin (or the parent charity's owner/admin)
 * edits the title, story, fundraising goal and optional end date. Entered from
 * the public campaign page when GET /campaigns/:id/can-manage says so, and the
 * PATCH itself is the final authority (a 403 shows a permission notice and sends
 * the person back). Money controls — currency, status, raised and payouts — are
 * deliberately not here; those live in the owner's dashboard.
 */
import { useEffect, useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { api, ApiError } from "@/lib/api";
import { env } from "@/lib/env";

type ManageCampaign = {
  id: string;
  title: string;
  story: string | null;
  goal: number;
  daysLeft: number | null;
  charity: { id: string; name: string; verified?: boolean };
};

const is403 = (e: unknown) => e instanceof ApiError && e.status === 403;

/** Accepts a YYYY-MM-DD date; null for empty, "invalid" for anything unparseable. */
function parseEndDate(s: string): Date | null | "invalid" {
  const t = s.trim();
  if (!t) return null;
  const d = new Date(t);
  return isNaN(d.getTime()) ? "invalid" : d;
}

function Label({ children }: { children: string }) {
  return <Text className="text-sm text-muted">{children}</Text>;
}

export default function ManageCampaign() {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const campaignId = id ?? "";

  const [loading, setLoading] = useState(env.hasBackend);
  const [busy, setBusy] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [story, setStory] = useState("");
  const [goal, setGoal] = useState("");
  const [endDate, setEndDate] = useState("");
  const [clearEnd, setClearEnd] = useState(false);
  const [daysLeft, setDaysLeft] = useState<number | null>(null);

  // Canonical values to diff against, so we PATCH only what actually changed.
  const [init, setInit] = useState<{ title: string; story: string | null; goal: number } | null>(null);

  useEffect(() => {
    if (!env.hasBackend) {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const c = await api.get<ManageCampaign>(`/campaigns/${campaignId}`);
        if (!active) return;
        setTitle(c.title ?? "");
        setStory(c.story ?? "");
        setGoal(c.goal != null ? String(c.goal) : "");
        setDaysLeft(c.daysLeft ?? null);
        setInit({ title: c.title ?? "", story: c.story ?? null, goal: c.goal });
      } catch (e) {
        if (active && is403(e)) setForbidden(true);
        else if (active) setNotice("Couldn't load this campaign. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [campaignId]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace(`/campaign/${campaignId}`));

  const denied = () => {
    setForbidden(true);
    Alert.alert("No permission", "You don't have permission to manage this campaign.");
  };

  const save = async () => {
    if (!init || busy) return;
    const body: Record<string, unknown> = {};

    const t = title.trim();
    if (!t) {
      setNotice("Give the campaign a title.");
      return;
    }
    if (t !== init.title) body.title = t;

    const nextStory = story.trim() === "" ? null : story;
    if (nextStory !== init.story) body.story = nextStory;

    const g = parseFloat(goal);
    if (isNaN(g) || g <= 0) {
      setNotice("Enter a fundraising goal greater than zero.");
      return;
    }
    if (g !== init.goal) body.goalCents = Math.round(g * 100);

    if (clearEnd) {
      body.endsAt = null;
    } else if (endDate.trim()) {
      const d = parseEndDate(endDate);
      if (d === "invalid") {
        setNotice("Enter the end date as YYYY-MM-DD, or leave it blank.");
        return;
      }
      if (d) body.endsAt = d.toISOString();
    }

    if (Object.keys(body).length === 0) {
      goBack();
      return;
    }

    setNotice(null);
    setBusy(true);
    try {
      await api.patch(`/campaigns/${campaignId}`, body);
      goBack();
    } catch (e) {
      setBusy(false);
      if (is403(e)) denied();
      else setNotice("Couldn't save your changes. Please try again.");
    }
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12 gap-2">
        <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Back" onPress={goBack}>
          <AppIcon name="back" size={24} color={tc.foreground} />
        </Pressable>
        <Text className="flex-1 font-display text-2xl text-foreground">Manage campaign</Text>
        {!loading && !forbidden ? (
          <Pressable hitSlop={8} className="px-2" accessibilityRole="button" disabled={busy} onPress={save}>
            <Text className="font-bold text-base" style={{ color: busy ? tc.muted : colors.brand.bright }}>{busy ? "Saving…" : "Save"}</Text>
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center"><ActivityIndicator color={colors.brand.bright} /></View>
      ) : forbidden ? (
        <View className="flex-1 items-center justify-center px-8 gap-4">
          <View className="w-12 h-12 rounded-full items-center justify-center" style={{ backgroundColor: "rgba(224,182,58,0.14)" }}>
            <AppIcon name="lock" size={24} color={colors.gold.DEFAULT} />
          </View>
          <Text className="text-center text-[15px] leading-6 text-foreground">You don't have permission to manage this campaign.</Text>
          <Pressable className="rounded-full px-7 py-3.5" style={{ backgroundColor: colors.brand.bright }} accessibilityRole="button" onPress={goBack}>
            <Text className="font-bold" style={{ color: colors.brand.deep }}>Go back</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 20 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {notice ? (
            <View accessibilityRole="alert" className="bg-foreground/5 border rounded-2xl p-4" style={{ borderColor: tc.danger }}>
              <Text className="text-sm leading-5 text-foreground">{notice}</Text>
            </View>
          ) : null}

          {/* Title */}
          <View className="gap-1.5">
            <Label>Title</Label>
            <TextInput
              aria-label="Title"
              className="bg-foreground/5 border border-border rounded-xl px-4 h-12 text-foreground"
              placeholder="A short, clear campaign title"
              placeholderTextColor={tc.muted}
              value={title}
              onChangeText={setTitle}
              keyboardAppearance={scheme}
            />
          </View>

          {/* Story */}
          <View className="gap-1.5">
            <Label>Story</Label>
            <TextInput
              aria-label="Story"
              className="bg-foreground/5 border border-border rounded-xl px-4 py-3 text-foreground min-h-[140px]"
              style={{ textAlignVertical: "top" }}
              multiline
              placeholder="Tell people what this campaign is for and the difference their gift makes."
              placeholderTextColor={tc.muted}
              value={story}
              onChangeText={setStory}
              keyboardAppearance={scheme}
            />
          </View>

          {/* Goal */}
          <View className="gap-1.5">
            <Label>Fundraising goal</Label>
            <View className="flex-row items-center bg-foreground/5 border border-border rounded-xl px-4 h-12">
              <Text className="text-lg font-display text-money">$</Text>
              <TextInput
                aria-label="Fundraising goal"
                className="flex-1 ml-1 text-foreground"
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={tc.muted}
                value={goal}
                onChangeText={setGoal}
                keyboardAppearance={scheme}
              />
            </View>
          </View>

          {/* End date */}
          <View className="gap-1.5">
            <Label>Campaign end date (optional)</Label>
            {daysLeft != null ? (
              <Text className="text-sm text-muted leading-5">
                {daysLeft > 0 ? `Currently ${daysLeft} day${daysLeft === 1 ? "" : "s"} left.` : "This campaign has no time left on its current end date."}
              </Text>
            ) : null}
            <TextInput
              aria-label="Campaign end date"
              className="bg-foreground/5 border border-border rounded-xl px-4 h-12 text-foreground"
              style={{ opacity: clearEnd ? 0.4 : 1 }}
              editable={!clearEnd}
              autoCapitalize="none"
              placeholder="YYYY-MM-DD"
              placeholderTextColor={tc.muted}
              value={endDate}
              onChangeText={setEndDate}
              keyboardAppearance={scheme}
            />
            <Pressable
              className="flex-row items-center gap-2.5 mt-1"
              accessibilityRole="checkbox"
              accessibilityState={{ checked: clearEnd }}
              onPress={() => setClearEnd((v) => !v)}
            >
              <View
                className="w-5 h-5 rounded-md items-center justify-center border"
                style={{ borderColor: clearEnd ? colors.brand.bright : tc.border, backgroundColor: clearEnd ? colors.brand.bright : "transparent" }}
              >
                {clearEnd ? <AppIcon name="check" size={14} color={colors.brand.deep} /> : null}
              </View>
              <Text className="text-[15px] text-foreground">Run with no end date</Text>
            </Pressable>
            <Text className="text-sm text-muted leading-5">Set a new date, or tick the box to remove the end date. Leave both as they are to keep it unchanged.</Text>
          </View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}
