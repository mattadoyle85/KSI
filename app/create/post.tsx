/**
 * New post — Instagram-style, gallery-first, multi-step.
 *
 * Step 1 "pick": a live preview on top, the in-app media grid below (native) or
 * the one-tap library picker (web), the Photos/Video toggle, and the
 * Post/Story/Reel/Live mode switcher — all laid out in normal flow so nothing
 * overlaps at mobile or web widths. (The switcher used to be absolutely
 * positioned, which on web paints above the static grid/toggle and collided
 * with "Choose from library"; it now sits in a static footer instead.)
 * Step 2 "edit": a large preview with a strip of preview filters.
 * Step 3 "compose": caption, tag people, an optional campaign and the audience,
 * then a glossy Share.
 *
 * The preview is sized from the window width (never a runtime-measured width),
 * so a picked photo always fills the frame instead of collapsing behind the
 * backing.
 */
import { useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from "react-native";
import { EmojiPicker } from "@/features/emoji/EmojiPicker";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { VideoPlayer } from "@/components/VideoPlayer";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { sampleCampaign } from "@/features/give/sampleCampaigns";
import { env } from "@/lib/env";
import { type PickedMedia } from "@/features/create/upload";
import { startUpload } from "@/features/create/uploadQueue";
import { MediaGrid } from "@/features/create/MediaGrid";
import { CreateModeSwitcher } from "@/features/create/CreateModeSwitcher";
import { TOPICS } from "@/features/topics/topics";

type Step = "pick" | "edit" | "compose";

/**
 * Preview-only "filters" — a translucent tint laid over the media in the edit
 * step. They're an edit affordance for now (the picked bytes are uploaded
 * unchanged), so the selection is kept in UI state and not sent to the backend.
 */
const FILTERS: { key: string; label: string; overlay: string | null }[] = [
  { key: "none", label: "Original", overlay: null },
  { key: "warm", label: "Warm", overlay: "rgba(224,182,58,0.18)" },
  { key: "cool", label: "Cool", overlay: "rgba(56,151,240,0.16)" },
  { key: "fade", label: "Fade", overlay: "rgba(255,255,255,0.14)" },
  { key: "dim", label: "Dim", overlay: "rgba(10,20,16,0.24)" },
];

/** A glossy brand pill — the "Next"/"Share" affordance across the flow. */
function GlossyButton({
  label,
  onPress,
  disabled,
  size = "md",
  full,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  size?: "sm" | "md";
  full?: boolean;
}) {
  const tc = useThemeColors();
  const bg = disabled ? tc.foreground + "1f" : colors.brand.bright;
  const fg = disabled ? tc.muted : colors.brand.deep;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={{
        alignSelf: full ? "stretch" : "flex-start",
        alignItems: "center",
        borderRadius: 999,
        overflow: "hidden",
        backgroundColor: bg,
        paddingVertical: size === "sm" ? 7 : 13,
        paddingHorizontal: size === "sm" ? 18 : 24,
        ...(disabled
          ? {}
          : {
              shadowColor: colors.brand.bright,
              shadowOpacity: 0.35,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 4,
            }),
      }}
    >
      {/* top specular gloss (clipped to the pill by overflow:hidden) */}
      {disabled ? null : (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, height: "50%", backgroundColor: "rgba(255,255,255,0.25)" }}
        />
      )}
      <Text style={{ color: fg, fontWeight: "800", fontSize: size === "sm" ? 14 : 16 }}>{label}</Text>
    </Pressable>
  );
}

export default function CreatePost() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState<Step>("pick");
  const [media, setMedia] = useState<PickedMedia[]>([]);
  const [mediaKind, setMediaKind] = useState<"images" | "videos">("images");
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<string>("none");
  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [showTags, setShowTags] = useState(false);
  const [topics, setTopics] = useState<string[]>([]);
  const [campaign, setCampaign] = useState<string | null>(null);
  const [audience, setAudience] = useState<"Everyone" | "Followers">("Everyone");
  const [showEmoji, setShowEmoji] = useState(false);

  const isVideo = media[0]?.type === "video";
  const hasMedia = media.length > 0;
  const canPost = hasMedia || caption.trim().length > 0;
  const previewH = Math.min(width, 440);
  const overlay = FILTERS.find((f) => f.key === filter)?.overlay ?? null;

  const addTag = () => {
    const t = tagDraft.trim().replace(/^@+/, "");
    if (t && !tags.includes(t)) setTags((cur) => [...cur, t]);
    setTagDraft("");
  };

  const post = () => {
    if (!canPost) return;
    if (!env.apiConfigured) {
      Alert.alert("Demo", "Connect a backend to publish posts.", [{ text: "OK", onPress: () => router.back() }]);
      return;
    }
    const visibility = audience === "Everyone" ? "public" : "followers";
    // Fold tagged people into the caption as @mentions so the tags aren't lost
    // (no backend tag field yet — kept intentionally simple for now).
    const finalCaption =
      [caption.trim(), tags.map((t) => `@${t}`).join(" ")].filter(Boolean).join("\n").trim() || undefined;
    // Hand off to the background upload queue and go straight back to the feed;
    // the "Posting…" pill tracks the upload and the feed refreshes when it lands.
    startUpload({
      kind: "post",
      media: isVideo ? [media[0]] : media,
      mediaType: isVideo ? "video" : media.length ? "image" : undefined,
      caption: finalCaption,
      visibility,
      tags: topics.length ? topics : undefined,
    });
    router.replace("/(tabs)");
  };

  // Shared media preview (used by the pick + edit steps). `tinted` overlays the
  // selected filter on top of the media.
  const renderPreview = (tinted: boolean) => (
    <View style={{ width, height: previewH, backgroundColor: hasMedia ? "#000" : tc.card }}>
      {hasMedia ? (
        isVideo ? (
          <VideoPlayer url={media[0].uri} muted style={{ width: "100%", height: "100%" }} />
        ) : (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {media.map((m, i) => (
              <Image key={`${m.uri}:${i}`} source={{ uri: m.uri }} style={{ width, height: previewH }} contentFit="cover" />
            ))}
          </ScrollView>
        )
      ) : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 32 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: colors.brand.bright + "1f" }}>
            <AppIcon name={mediaKind === "videos" ? "clips" : "image"} size={30} color={colors.brand.bright} />
          </View>
          <Text style={{ color: tc.foreground, fontWeight: "700", fontSize: 16 }}>
            {mediaKind === "videos" ? "Add a video" : "Add photos"}
          </Text>
          <Text style={{ color: tc.muted, fontSize: 13, textAlign: "center" }}>
            {mediaKind === "videos"
              ? "Pick a video below to get started."
              : "Pick from your library below to get started."}
          </Text>
        </View>
      )}
      {tinted && overlay ? (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: overlay }} />
      ) : null}
      {hasMedia && !isVideo && media.length > 1 ? (
        <View style={{ position: "absolute", top: 10, right: 10, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>
            {Math.min(page + 1, media.length)}/{media.length}
          </Text>
        </View>
      ) : null}
    </View>
  );

  // ── Step 1: pick from the gallery ──────────────────────────────────────────
  if (step === "pick") {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center justify-between px-4 h-14">
          <Pressable hitSlop={8} onPress={() => router.back()}>
            <Text className="text-foreground text-base">Cancel</Text>
          </Pressable>
          <Text className="font-semibold text-foreground">New post</Text>
          <GlossyButton size="sm" label="Next" disabled={!hasMedia} onPress={() => setStep("edit")} />
        </View>

        {renderPreview(false)}

        <View className="px-4 py-2 flex-row items-center justify-between">
          {/* Photos / Video picker toggle */}
          <View className="flex-row rounded-full overflow-hidden border border-border">
            {(["images", "videos"] as const).map((k) => {
              const on = mediaKind === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    if (!on) {
                      setMediaKind(k);
                      setMedia([]);
                      setPage(0);
                    }
                  }}
                  className="px-4 py-1.5"
                  style={{ backgroundColor: on ? tc.foreground : "transparent" }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={{ color: on ? tc.background : tc.muted, fontWeight: "600", fontSize: 13 }}>
                    {k === "images" ? "Photos" : "Video"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {hasMedia ? <Text className="text-xs text-muted">{media.length} selected</Text> : null}
        </View>

        {/* The gallery grid (native) / library picker (web) */}
        <View style={{ flex: 1 }}>
          <MediaGrid kind={mediaKind} multiple={mediaKind === "images"} selected={media} onChange={setMedia} />
        </View>

        {/* Mode switcher — static footer, so it never paints over the grid/toggle */}
        <View style={{ paddingTop: 10, paddingBottom: insets.bottom + 10, alignItems: "center" }}>
          <CreateModeSwitcher active="post" />
        </View>
      </View>
    );
  }

  // ── Step 2: edit (preview + filters) ────────────────────────────────────────
  if (step === "edit") {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center justify-between px-4 h-14">
          <Pressable hitSlop={8} onPress={() => setStep("pick")}>
            <Text className="text-foreground text-base">Back</Text>
          </Pressable>
          <Text className="font-semibold text-foreground">Edit</Text>
          <GlossyButton size="sm" label="Next" onPress={() => setStep("compose")} />
        </View>

        {renderPreview(true)}

        <View className="flex-row items-center gap-2 px-4 pt-5 pb-2">
          <AppIcon name="sparkles" size={18} color={colors.brand.bright} />
          <Text className="font-semibold text-foreground">Filters</Text>
          <Text className="text-xs text-muted">· preview</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
          {FILTERS.map((f) => {
            const on = f.key === filter;
            const thumb = hasMedia && !isVideo ? media[0].uri : null;
            return (
              <Pressable key={f.key} onPress={() => setFilter(f.key)} style={{ alignItems: "center", gap: 6 }} accessibilityRole="button" accessibilityState={{ selected: on }}>
                <View
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: 12,
                    overflow: "hidden",
                    backgroundColor: tc.foreground + "12",
                    borderWidth: on ? 2 : 1,
                    borderColor: on ? colors.brand.bright : tc.foreground + "1f",
                  }}
                >
                  {thumb ? <Image source={{ uri: thumb }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : null}
                  {f.overlay ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: f.overlay }} /> : null}
                </View>
                <Text style={{ fontSize: 12, fontWeight: on ? "700" : "500", color: on ? tc.foreground : tc.muted }}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  // ── Step 3: compose (caption, tag people, campaign, audience) ───────────────
  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-4 h-14">
        <Pressable hitSlop={8} onPress={() => setStep("edit")}>
          <Text className="text-foreground text-base">Back</Text>
        </Pressable>
        <Text className="font-semibold text-foreground">New post</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        {/* Chosen media summary */}
        {hasMedia ? (
          <View className="flex-row items-center gap-3">
            <View style={{ width: 64, height: 80, borderRadius: 10, overflow: "hidden", backgroundColor: "#000" }}>
              {isVideo ? (
                <VideoPlayer url={media[0].uri} muted style={{ width: "100%", height: "100%" }} />
              ) : (
                <Image source={{ uri: media[0].uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
              )}
              {overlay ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: overlay }} /> : null}
            </View>
            <Text className="text-muted">
              {isVideo ? "1 video" : media.length > 1 ? `${media.length} photos` : "1 photo"}
            </Text>
            <Pressable hitSlop={8} className="ml-auto" onPress={() => setStep("edit")}>
              <Text style={{ color: colors.brand.bright, fontWeight: "700" }}>Edit</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Caption */}
        <TextInput
          className="text-[15px] text-foreground min-h-[60px]"
          style={{ textAlignVertical: "top" }}
          multiline
          placeholder="Write a caption…"
          placeholderTextColor={tc.muted}
          value={caption}
          onChangeText={setCaption}
        />
        <Pressable hitSlop={6} onPress={() => setShowEmoji((v) => !v)} className="self-start py-1">
          <AppIcon name="smile" size={22} color={showEmoji ? colors.brand.bright : tc.muted} />
        </Pressable>
        {showEmoji ? (
          <View className="rounded-2xl overflow-hidden border border-border mb-2">
            <EmojiPicker height={240} onSelect={(e) => setCaption((c) => c + e)} />
          </View>
        ) : null}

        {/* Tag people */}
        <View className="border-t border-b border-border py-4 gap-3">
          <Pressable className="flex-row items-center gap-3" onPress={() => setShowTags((v) => !v)}>
            <AppIcon name="profile" size={22} color={tc.foreground} />
            <View className="flex-1">
              <Text className="font-semibold text-foreground">Tag people</Text>
              <Text className="text-sm text-muted">
                {tags.length ? `${tags.length} tagged` : "Mention people in this post"}
              </Text>
            </View>
            <AppIcon name="chevron" size={18} color={tc.muted} />
          </Pressable>

          {tags.length ? (
            <View className="flex-row flex-wrap gap-2">
              {tags.map((t) => (
                <View key={t} className="flex-row items-center gap-1 rounded-full bg-foreground/10 pl-3 pr-2 py-1.5">
                  <Text className="text-sm text-foreground">@{t}</Text>
                  <Pressable hitSlop={6} onPress={() => setTags((cur) => cur.filter((x) => x !== t))} accessibilityRole="button" accessibilityLabel={`Remove ${t}`}>
                    <AppIcon name="close" size={14} color={tc.muted} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          {showTags ? (
            <View className="flex-row items-center gap-2">
              <View className="flex-1 flex-row items-center rounded-full border border-border px-3">
                <Text className="text-muted">@</Text>
                <TextInput
                  className="flex-1 text-[15px] text-foreground py-2 pl-1"
                  placeholder="Add a name or handle"
                  placeholderTextColor={tc.muted}
                  value={tagDraft}
                  onChangeText={setTagDraft}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onSubmitEditing={addTag}
                  returnKeyType="done"
                />
              </View>
              <GlossyButton size="sm" label="Add" disabled={!tagDraft.trim()} onPress={addTag} />
            </View>
          ) : null}
        </View>

        {/* Topics — real tags that drive the Home "Topics" feed. */}
        <View className="border-b border-border pb-4 gap-3">
          <View className="flex-row items-center gap-3">
            <AppIcon name="sparkles" size={22} color={colors.brand.bright} />
            <View className="flex-1">
              <Text className="font-semibold text-foreground">Topics</Text>
              <Text className="text-sm text-muted">
                {topics.length ? `${topics.length} chosen` : "Help people find this in their topics feed"}
              </Text>
            </View>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {TOPICS.map((t) => {
              const on = topics.includes(t.id);
              return (
                <Pressable
                  key={t.id}
                  onPress={() =>
                    setTopics((cur) => (on ? cur.filter((x) => x !== t.id) : [...cur, t.id]))
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    borderRadius: 999,
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    backgroundColor: on ? colors.brand.bright : tc.foreground + "0d",
                    borderWidth: 1,
                    borderColor: on ? colors.brand.bright : tc.border,
                  }}
                >
                  <AppIcon name={t.icon} size={14} color={on ? colors.brand.deep : tc.muted} />
                  <Text style={{ fontSize: 13, fontWeight: on ? "700" : "500", color: on ? colors.brand.deep : tc.foreground }}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Attach campaign */}
        <Pressable
          className="flex-row items-center gap-3 border-b border-border pb-4"
          onPress={() => setCampaign((c) => (c ? null : "camp-6"))}
        >
          <AppIcon name="give" size={22} color={colors.gold.DEFAULT} />
          <View className="flex-1">
            <Text className="font-semibold text-foreground">Attach a campaign</Text>
            <Text className="text-sm text-muted">
              {campaign ? sampleCampaign(campaign).title : "Let people give from this post"}
            </Text>
          </View>
          {campaign ? (
            <View className="w-6 h-6 rounded-md items-center justify-center bg-gold">
              <AppIcon name="check" size={16} color="#0a1410" />
            </View>
          ) : (
            <AppIcon name="chevron" size={18} color={tc.muted} />
          )}
        </Pressable>

        {/* Audience */}
        <Pressable
          className="flex-row items-center gap-3"
          onPress={() => setAudience((a) => (a === "Everyone" ? "Followers" : "Everyone"))}
        >
          <AppIcon name="globe" size={22} color={tc.foreground} />
          <Text className="flex-1 font-semibold text-foreground">Who can see this</Text>
          <Text className="text-muted">{audience}</Text>
          <AppIcon name="chevron" size={18} color={tc.muted} />
        </Pressable>
      </ScrollView>

      {/* Share — glossy, pinned footer */}
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: insets.bottom + 10 }}>
        <GlossyButton full label="Share" disabled={!canPost} onPress={post} />
      </View>
    </KeyboardAvoidingView>
  );
}
