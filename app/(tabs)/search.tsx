import { useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView, FlatList } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { colorFromId, compact, money } from "@/lib/format";
import { sampleTiles, packColumns, sampleCharities } from "@/features/discover/sample";
import { sampleCampaign } from "@/features/give/sampleCampaigns";
import { useCampaignList } from "@/features/give/useCampaigns";
import { useLiveStreams } from "@/features/live/useStream";
import { useCharities } from "@/features/give/useCharities";
import { useSearch } from "@/features/discover/useSearch";
import { useExplore } from "@/features/discover/useExplore";
import { Image } from "expo-image";

const SEGMENTS = ["Posts", "Campaigns", "Charities", "Streams"] as const;
const VERIFIED_BLUE = "#5b7cf0";

function Tile({ id, ratio, kind }: { id: string; ratio: number; kind: string }) {
  return (
    <Pressable className="rounded-xl overflow-hidden mb-2" style={{ aspectRatio: 1 / ratio, backgroundColor: colorFromId(id) + "40" }}>
      <View className="flex-1 items-center justify-center">
        <AppIcon name={kind === "video" ? "clips" : "image"} size={28} color={colorFromId(id)} filled={kind === "video"} />
      </View>
      {kind !== "image" ? (
        <View className="absolute top-2 right-2">
          <AppIcon name={kind === "video" ? "clips" : "image"} size={16} color="#fff" filled />
        </View>
      ) : null}
    </Pressable>
  );
}

function ExploreTile({ item }: { item: import("@/features/feed/types").PostItem }) {
  const uri = item.thumbnailUrl ?? item.imageUrl;
  const isVideo = item.mediaType === "video";
  return (
    <Pressable className="w-1/3 p-0.5" onPress={() => router.push(`/comments/${item.id}`)}>
      <View className="aspect-square overflow-hidden bg-brand-deep items-end p-1.5" style={{ backgroundColor: colorFromId(item.id) + "30" }}>
        {uri ? (
          <Image source={{ uri }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" />
        ) : null}
        {isVideo ? <AppIcon name="clips" size={16} color="#fff" filled /> : null}
      </View>
    </Pressable>
  );
}

function PostsGrid() {
  const explore = useExplore();
  if (explore && explore.length > 0) {
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 10 }}>
        <View className="flex-row flex-wrap">
          {explore.map((p) => (
            <ExploreTile key={p.id} item={p} />
          ))}
        </View>
      </ScrollView>
    );
  }
  const cols = packColumns(sampleTiles, 2);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 12 }}>
      <View className="flex-row gap-2">
        {cols.map((col, i) => (
          <View key={i} className="flex-1">
            {col.map((t) => (
              <Tile key={t.id} {...t} />
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function CampaignsList() {
  const live = useCampaignList();
  const campaigns = live ?? [sampleCampaign("camp-6"), sampleCampaign("camp-77")];
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} showsVerticalScrollIndicator={false}>
      {campaigns.map((c) => {
        const pct = Math.min(100, Math.round((c.raised / c.goal) * 100));
        return (
          <Pressable key={c.id} className="bg-white/5 border border-brand-100 rounded-2xl p-4 gap-2" onPress={() => router.push(`/campaign/${c.id}`)}>
            <Text className="font-display text-lg text-text-dark" numberOfLines={1}>{c.title}</Text>
            <Text className="text-sm text-text-muted" numberOfLines={1}>{c.charity.name}</Text>
            <View className="h-1.5 rounded-full bg-brand-100 overflow-hidden mt-1">
              <View className="h-full bg-gold" style={{ width: `${pct}%` }} />
            </View>
            <Text className="text-sm"><Text className="font-semibold text-gold">{money(c.raised, c.currency)}</Text><Text className="text-text-muted"> of {money(c.goal, c.currency)} · {pct}%</Text></Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function CharitiesList() {
  const live = useCharities();
  const data = live
    ? live.map((c) => ({ id: c.id, name: c.name, handle: c.id, verified: c.verified, subtitle: c.mission ?? c.country ?? "Verified charity", real: true }))
    : sampleCharities.map((c) => ({ ...c, subtitle: `${compact(c.followers)} followers`, real: false }));
  return (
    <FlatList
      data={data}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 8 }}
      renderItem={({ item }) => (
        <Pressable
          className="flex-row items-center gap-3 px-4 py-3"
          onPress={() => router.push(item.real ? `/charity/${item.id}` : `/u/${item.id}`)}
        >
          <Avatar author={item} size={48} />
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="font-semibold text-text-dark" numberOfLines={1}>{item.name}</Text>
              {item.verified ? <AppIcon name="verified" size={14} color={VERIFIED_BLUE} filled /> : null}
            </View>
            <Text className="text-sm text-text-muted" numberOfLines={1}>{item.subtitle}</Text>
          </View>
          <Pressable className="rounded-full px-5 py-2" style={{ backgroundColor: colors.brand.bright }}>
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
  const liveStreams = useLiveStreams();
  const streams =
    liveStreams && liveStreams.length > 0
      ? liveStreams.map((s) => ({ id: s.id, title: s.title, host: s.host.name, viewers: s.viewers }))
      : SAMPLE_STREAMS;
  return (
    <ScrollView contentContainerStyle={{ padding: 12 }} showsVerticalScrollIndicator={false}>
      <View className="flex-row flex-wrap -m-1">
        {streams.map((s) => (
          <View key={s.id} className="w-1/2 p-1">
            <Pressable className="rounded-xl overflow-hidden" onPress={() => router.push(`/live/${s.id}`)}>
              <View className="aspect-[4/5] items-center justify-center" style={{ backgroundColor: colorFromId(s.id) + "33" }}>
                <AppIcon name="live" size={32} color={colorFromId(s.id)} />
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
    return <Text className="text-text-muted px-4 py-8">Searching…</Text>;
  }
  if (isEmpty) {
    return <Text className="text-text-muted px-4 py-8">No matches for “{query}”.</Text>;
  }
  return (
    <ScrollView contentContainerStyle={{ paddingVertical: 8 }} showsVerticalScrollIndicator={false}>
      {results.people.length > 0 ? (
        <Text className="px-4 pt-3 pb-1 text-xs font-semibold uppercase text-text-muted">People</Text>
      ) : null}
      {results.people.map((p) => (
        <Pressable key={p.id} className="flex-row items-center gap-3 px-4 py-2.5" onPress={() => router.push(`/u/${p.id}`)}>
          <Avatar author={p} size={44} />
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="font-semibold text-text-dark" numberOfLines={1}>{p.name}</Text>
              {p.verified ? <AppIcon name="verified" size={14} color={VERIFIED_BLUE} filled /> : null}
            </View>
            <Text className="text-sm text-text-muted">@{p.handle}</Text>
          </View>
        </Pressable>
      ))}

      {results.charities.length > 0 ? (
        <Text className="px-4 pt-4 pb-1 text-xs font-semibold uppercase text-text-muted">Charities</Text>
      ) : null}
      {results.charities.map((c) => (
        <Pressable key={c.id} className="flex-row items-center gap-3 px-4 py-2.5" onPress={() => router.push(`/charity/${c.id}`)}>
          <Avatar author={{ id: c.id, name: c.name, handle: c.id }} size={44} />
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text className="font-semibold text-text-dark" numberOfLines={1}>{c.name}</Text>
              {c.verified ? <AppIcon name="verified" size={14} color={VERIFIED_BLUE} filled /> : null}
            </View>
            <Text className="text-sm text-text-muted" numberOfLines={1}>{c.mission ?? "Verified charity"}</Text>
          </View>
        </Pressable>
      ))}

      {results.campaigns.length > 0 ? (
        <Text className="px-4 pt-4 pb-1 text-xs font-semibold uppercase text-text-muted">Campaigns</Text>
      ) : null}
      {results.campaigns.map((c) => {
        const pct = c.goal > 0 ? Math.min(100, Math.round((c.raised / c.goal) * 100)) : 0;
        return (
          <Pressable key={c.id} className="px-4 py-2.5" onPress={() => router.push(`/campaign/${c.id}`)}>
            <Text className="font-semibold text-text-dark" numberOfLines={1}>{c.title}</Text>
            <Text className="text-sm"><Text className="text-gold font-semibold">{money(c.raised, c.currency)}</Text><Text className="text-text-muted"> of {money(c.goal, c.currency)} · {pct}%</Text></Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default function Search() {
  const insets = useSafeAreaInsets();
  const [seg, setSeg] = useState<(typeof SEGMENTS)[number]>("Posts");
  const [q, setQ] = useState("");
  const searching = q.trim().length > 0;

  return (
    <View className="flex-1 bg-canvas-dark" style={{ paddingTop: insets.top }}>
      <Text className="font-display text-3xl text-text-dark px-4 pt-2 pb-3">Discover</Text>

      <View className="mx-4 flex-row items-center gap-2 bg-white/5 border border-brand-100 rounded-2xl px-3 h-12">
        <AppIcon name="search" size={20} color={colors.text.muted} />
        <TextInput
          className="flex-1 text-text-dark"
          placeholder="Search people, charities and causes"
          placeholderTextColor={colors.text.muted}
          value={q}
          onChangeText={setQ}
        />
      </View>

      {searching ? (
        <View className="flex-1">
          <SearchResults query={q} />
        </View>
      ) : (
        <>
          <View className="flex-row px-4 mt-4 border-b border-brand-100">
            {SEGMENTS.map((s) => {
              const active = s === seg;
              return (
                <Pressable key={s} className="mr-6 pb-2.5" onPress={() => setSeg(s)}>
                  <Text className={active ? "font-semibold" : "font-medium"} style={{ color: active ? colors.text.dark : colors.text.muted }}>
                    {s}
                  </Text>
                  {active ? <View className="h-0.5 rounded-full mt-2" style={{ backgroundColor: colors.brand.bright }} /> : null}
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
