import { useState } from "react";
import { ActivityIndicator, View, Text, TextInput, Pressable, ScrollView, FlatList, StyleSheet, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { EmptyState, SignInPrompt } from "@/components/EmptyState";
import type { LoadError } from "@/lib/api";
import { env } from "@/lib/env";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { colorFromId, compact, money } from "@/lib/format";
import { sampleTiles, sampleCharities } from "@/features/discover/sample";
import { sampleCampaign } from "@/features/give/sampleCampaigns";
import { useCampaigns } from "@/features/give/useCampaigns";
import { useLiveStreams } from "@/features/live/useStream";
import { streamPreviewUrl } from "@/features/live/preview";
import { useCharities } from "@/features/give/useCharities";
import { useSearch } from "@/features/discover/useSearch";
import type { IconName } from "@/components/icons";
import { useExplore } from "@/features/discover/useExplore";
import { MasonryGrid, type MasonryTile } from "@/features/discover/MasonryGrid";

const SEGMENTS = ["Posts", "Campaigns", "Charities", "Streams"] as const;

const TILE_RATIOS = [1, 1.3, 0.82, 1.15, 1.45, 0.92];
function ratioFor(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return TILE_RATIOS[h % TILE_RATIOS.length];
}

/** A live list with nothing in it: loading, needs sign-in, failed, or truly empty. */
function NothingHere({ loading, error, icon, empty }: { loading: boolean; error: LoadError | null; icon: IconName; empty: string }) {
  if (loading) return <ActivityIndicator color={colors.brand.bright} style={{ marginTop: 64 }} />;
  if (error === "signin") return <SignInPrompt icon={icon} title="Sign in to see this" />;
  if (error) return <EmptyState icon={icon} title="Couldn't load this" body="Check your connection and try again." />;
  return <EmptyState icon={icon} title={empty} />;
}

function PostsGrid() {
  const { items, loadMore, loading, error, hasMore } = useExplore();
  const live = !!items && items.length > 0;
  if (!live && !env.sampleContent) return <NothingHere loading={loading} error={error} icon="grid" empty="No posts yet" />;
  const tiles: MasonryTile[] = live
    ? items!.map((p) => ({
        key: p.id,
        ratio: ratioFor(p.id),
        uri: p.thumbnailUrl ?? p.imageUrl ?? undefined,
        videoUrl: p.videoUrl,
        isVideo: p.mediaType === "video",
        onPress: () => router.push(`/p/${p.id}`),
      }))
    : sampleTiles.map((t) => ({ key: t.id, ratio: t.ratio, isVideo: t.kind === "video" }));
  return (
    <MasonryGrid
      tiles={tiles}
      columns={2}
      onEndReached={live && hasMore ? loadMore : undefined}
      loading={live ? loading : false}
    />
  );
}

function CampaignsList() {
  const { campaigns: live, loading, error } = useCampaigns();
  if (!live?.length && !env.sampleContent) return <NothingHere loading={loading} error={error} icon="give" empty="No campaigns yet" />;
  const campaigns = live ?? [sampleCampaign("camp-6"), sampleCampaign("camp-77")];
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }} showsVerticalScrollIndicator={false}>
      {campaigns.map((c) => {
        const pct = Math.min(100, Math.round((c.raised / c.goal) * 100));
        return (
          <Pressable key={c.id} className="bg-foreground/5 border border-border rounded-2xl p-4 gap-2" onPress={() => router.push(`/campaign/${c.id}`)}>
            <Text className="font-display text-lg text-foreground" numberOfLines={1}>{c.title}</Text>
            <Text className="text-sm text-muted" numberOfLines={1}>{c.charity.name}</Text>
            <View className="h-1.5 rounded-full bg-border overflow-hidden mt-1">
              <View className="h-full bg-gold" style={{ width: `${pct}%` }} />
            </View>
            <Text className="text-sm"><Text className="font-semibold text-money">{money(c.raised, c.currency)}</Text><Text className="text-muted"> of {money(c.goal, c.currency)} · {pct}%</Text></Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function CharitiesList() {
  const { charities: live, loading, error } = useCharities();
  if (!live?.length && !env.sampleContent) return <NothingHere loading={loading} error={error} icon="verified" empty="No charities yet" />;
  const data = live
    ? live.map((c) => ({ id: c.id, name: c.name, handle: c.id, avatarUrl: c.logoUrl ?? undefined, verified: c.verified, subtitle: c.mission ?? c.country ?? "Verified charity", real: true }))
    : sampleCharities.map((c) => ({ ...c, subtitle: `${compact(c.followers)} followers`, real: false }));
  return (
    <FlatList
      data={data}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 8, paddingBottom: 110 }}
      renderItem={({ item }) => (
        <Pressable
          className="flex-row items-center gap-3 px-4 py-3"
          onPress={() => router.push(item.real ? `/charity/${item.id}` : `/u/${item.id}`)}
        >
          <Avatar author={item} size={48} shape="square" />
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="font-semibold text-foreground" numberOfLines={1}>{item.name}</Text>
              {item.verified ? <VerifiedBadge size={14} /> : null}
            </View>
            <Text className="text-sm text-muted" numberOfLines={1}>{item.subtitle}</Text>
          </View>
          <Pressable className="rounded-full px-5 py-2" style={{ backgroundColor: colors.brand.bright }} onPress={() => router.push(item.real ? `/charity/${item.id}` : `/u/${item.id}`)}>
            <Text className="font-bold text-sm" style={{ color: colors.brand.deep }}>View</Text>
          </Pressable>
        </Pressable>
      )}
    />
  );
}

const SAMPLE_STREAMS = [
  { id: "live-204", title: "Sunday Morning Worship", host: "Hope Chapel", viewers: 842 },
  { id: "live-91", title: "Well drilling — live from Turkana", host: "Living Wells", viewers: 311 },
  { id: "live-55", title: "Youth night", host: "SOS Kids", viewers: 128 },
  { id: "live-12", title: "Evening prayer", host: "Field of Hope", viewers: 64 },
];

function StreamsGrid() {
  const { streams: liveStreams, loading, error } = useLiveStreams();
  if (!liveStreams?.length && !env.sampleContent) return <NothingHere loading={loading} error={error} icon="live" empty="No one is live right now" />;
  const streams =
    liveStreams && liveStreams.length > 0
      ? liveStreams.map((s) => ({ id: s.id, title: s.title, host: s.host.name, viewers: s.viewers, preview: streamPreviewUrl(s.playbackUrl) }))
      : SAMPLE_STREAMS.map((s) => ({ ...s, preview: undefined as string | undefined }));
  return (
    <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
      <View className="flex-row flex-wrap -m-1">
        {streams.map((s) => (
          <View key={s.id} className="w-1/2 p-1">
            <Pressable className="rounded-xl overflow-hidden" onPress={() => router.push(`/live/${s.id}`)}>
              <View className="aspect-[4/5] items-center justify-center" style={{ backgroundColor: colorFromId(s.id) + "33" }}>
                {s.preview ? (
                  <Image source={{ uri: s.preview }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
                ) : (
                  <AppIcon name="live" size={32} color={colorFromId(s.id)} />
                )}
                <View className="absolute top-2 left-2 flex-row items-center bg-danger px-2 py-0.5 rounded-full gap-1">
                  <View className="w-1.5 h-1.5 rounded-full bg-white" />
                  <Text className="text-white text-[10px] font-bold">LIVE</Text>
                </View>
                <View className="absolute top-2 right-2 flex-row items-center bg-black/55 px-1.5 py-0.5 rounded-full gap-1">
                  <AppIcon name="eye" size={11} color="#fff" filled />
                  <Text className="text-white text-[10px]">{compact(s.viewers)}</Text>
                </View>
                <View className="absolute bottom-0 left-0 right-0 p-2 bg-black/40">
                  <Text className="text-white text-xs font-semibold" numberOfLines={1}>{s.title}</Text>
                  <Text className="text-white/70 text-[11px]" numberOfLines={1}>{s.host}</Text>
                </View>
              </View>
            </Pressable>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function SearchResults({ query }: { query: string }) {
  const { results, loading, isEmpty } = useSearch(query);
  if (loading && isEmpty) {
    return <Text className="text-muted px-4 py-8">Searching…</Text>;
  }
  if (isEmpty) {
    return <Text className="text-muted px-4 py-8">No matches for “{query}”.</Text>;
  }
  return (
    <ScrollView contentContainerStyle={{ paddingVertical: 8, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
      {results.people.length > 0 ? (
        <Text className="px-4 pt-3 pb-1 text-xs font-semibold uppercase text-muted">People</Text>
      ) : null}
      {results.people.map((p) => (
        <Pressable key={p.id} className="flex-row items-center gap-3 px-4 py-2.5" onPress={() => router.push(`/u/${p.id}`)}>
          <Avatar author={p} size={44} />
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="font-semibold text-foreground" numberOfLines={1}>{p.name}</Text>
              {p.verified ? <VerifiedBadge size={14} /> : null}
            </View>
            <Text className="text-sm text-muted">@{p.handle}</Text>
          </View>
        </Pressable>
      ))}

      {results.charities.length > 0 ? (
        <Text className="px-4 pt-4 pb-1 text-xs font-semibold uppercase text-muted">Charities</Text>
      ) : null}
      {results.charities.map((c) => (
        <Pressable key={c.id} className="flex-row items-center gap-3 px-4 py-2.5" onPress={() => router.push(`/charity/${c.id}`)}>
          <Avatar author={{ id: c.id, name: c.name, handle: c.id, avatarUrl: c.logoUrl ?? undefined }} size={44} shape="square" />
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="font-semibold text-foreground" numberOfLines={1}>{c.name}</Text>
              {c.verified ? <VerifiedBadge size={14} /> : null}
            </View>
            <Text className="text-sm text-muted" numberOfLines={1}>{c.mission ?? "Verified charity"}</Text>
          </View>
        </Pressable>
      ))}

      {results.campaigns.length > 0 ? (
        <Text className="px-4 pt-4 pb-1 text-xs font-semibold uppercase text-muted">Campaigns</Text>
      ) : null}
      {results.campaigns.map((c) => {
        const pct = c.goal > 0 ? Math.min(100, Math.round((c.raised / c.goal) * 100)) : 0;
        return (
          <Pressable key={c.id} className="px-4 py-2.5" onPress={() => router.push(`/campaign/${c.id}`)}>
            <Text className="font-semibold text-foreground" numberOfLines={1}>{c.title}</Text>
            <Text className="text-sm"><Text className="text-money font-semibold">{money(c.raised, c.currency)}</Text><Text className="text-muted"> of {money(c.goal, c.currency)} · {pct}%</Text></Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default function Search() {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  // An optional ?seg=Campaigns deep-link (e.g. from Activity → "Find a cause")
  // opens straight to that segment instead of the default Posts tab.
  const { seg: segParam } = useLocalSearchParams<{ seg?: string }>();
  const initialSeg = (SEGMENTS as readonly string[]).includes(segParam ?? "")
    ? (segParam as (typeof SEGMENTS)[number])
    : "Posts";
  const [seg, setSeg] = useState<(typeof SEGMENTS)[number]>(initialSeg);
  const [q, setQ] = useState("");
  const searching = q.trim().length > 0;
  // TEMP diagnostic: shows the logical window size so we can read the exact width
  // the unfolded Duo reports (the two-pane layout keys off width). Remove once the
  // fold layout is dialled in.
  const { width: winW, height: winH } = useWindowDimensions();

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-baseline px-4 pt-2 pb-3 gap-2">
        <Text className="font-display text-3xl text-foreground">Discover</Text>
        <Text style={{ color: tc.muted, fontSize: 11, fontWeight: "600" }}>{Math.round(winW)}×{Math.round(winH)}</Text>
      </View>

      <View className="mx-4 flex-row items-center gap-2.5 bg-foreground/[0.06] rounded-xl px-3.5 h-12">
        <AppIcon name="search" size={19} color={tc.muted} />
        <TextInput
          className="flex-1 text-foreground"
          // Explicit height + zero vertical padding so the text/placeholder is
          // vertically centred in the pill and not clipped at the top on iOS.
          style={{ height: "100%", paddingVertical: 0, fontSize: 15 }}
          placeholder="Search people, charities and causes"
          placeholderTextColor={tc.muted}
          value={q}
          onChangeText={setQ}
          keyboardAppearance={scheme}
        />
      </View>

      {searching ? (
        <View className="flex-1">
          <SearchResults query={q} />
        </View>
      ) : (
        <>
          <View className="flex-row px-4 mt-4 border-b border-border">
            {SEGMENTS.map((s) => {
              const active = s === seg;
              return (
                <Pressable key={s} className="mr-6 pb-2.5" onPress={() => setSeg(s)}>
                  <Text className={active ? "font-semibold" : "font-medium"} style={{ color: active ? tc.foreground : tc.muted }}>
                    {s}
                  </Text>
                  {active ? <View className="h-0.5 rounded-full mt-2" style={{ backgroundColor: tc.foreground }} /> : null}
                </Pressable>
              );
            })}
          </View>

          <View className="flex-1">
            {seg === "Posts" ? <PostsGrid /> : null}
            {seg === "Campaigns" ? <CampaignsList /> : null}
            {seg === "Charities" ? <CharitiesList /> : null}
            {seg === "Streams" ? <StreamsGrid /> : null}
          </View>
        </>
      )}
    </View>
  );
}
