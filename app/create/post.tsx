/**
 * New post — Instagram-style, gallery-first.
 *
 * Step 1 "pick": a live preview on top, the in-app media grid below (native) or
 * the one-tap library picker (web), and the Post/Story/Reel/Live switcher
 * pinned at the bottom. Step 2 "compose": caption, an optional campaign and the
 * audience, then Post.
 *
 * The preview is sized from the window width (never a runtime-measured width),
 * so a picked photo always fills the frame instead of collapsing behind the
 * green backing.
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
import { uploadMedia, createPost, type PickedMedia } from "@/features/create/upload";
import { MediaGrid } from "@/features/create/MediaGrid";
import { CreateModeSwitcher } from "@/features/create/CreateModeSwitcher";

export default function CreatePost() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState<"pick" | "compose">("pick");
  const [media, setMedia] = useState<PickedMedia[]>([]);
  const [mediaKind, setMediaKind] = useState<"images" | "videos">("images");
  const [page, setPage] = useState(0);
  const [caption, setCaption] = useState("");
  const [campaign, setCampaign] = useState<string | null>(null);
  const [audience, setAudience] = useState<"Everyone" | "Followers">("Everyone");
  const [busy, setBusy] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);

  const isVideo = media[0]?.type === "video";
  const hasMedia = media.length > 0;
  const canPost = (hasMedia || caption.trim().length > 0) && !busy;

  const post = async () => {
    if (!env.apiConfigured) {
      Alert.alert("Demo", "Connect a backend to publish posts.", [{ text: "OK", onPress: () => router.back() }]);
      return;
    }
    setBusy(true);
    const visibility = audience === "Everyone" ? "public" : "followers";
    try {
      if (isVideo) {
        const { mediaId } = await uploadMedia(media[0]);
        await createPost({ caption: caption.trim() || undefined, mediaIds: [mediaId], mediaType: "video", visibility });
      } else if (media.length) {
        const uploaded = await Promise.all(media.map((m) => uploadMedia(m)));
        await createPost({ caption: caption.trim() || undefined, mediaIds: uploaded.map((u) => u.mediaId), mediaType: "image", visibility });
      } else {
        await createPost({ caption: caption.trim() || undefined, visibility });
      }
      router.replace("/(tabs)");
    } catch {
      setBusy(false);
      Alert.alert("Couldn't post", "Something went wrong publishing your post. Please try again.");
    }
  };

  // ── Step 1: pick from the gallery ──────────────────────────────────────────
  if (step === "pick") {
    const previewH = Math.min(width, 420);
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center justify-between px-4 h-12">
          <Pressable hitSlop={8} onPress={() => router.back()}>
            <Text className="text-foreground text-base">Cancel</Text>
          </Pressable>
          <Text className="font-semibold text-foreground">New post</Text>
          <Pressable hitSlop={8} onPress={() => hasMedia && setStep("compose")} disabled={!hasMedia}>
            <Text className="font-bold text-base" style={{ color: hasMedia ? colors.brand.bright : tc.muted }}>
              Next
            </Text>
          </Pressable>
        </View>

        {/* Live preview of the current selection */}
        <View style={{ width, height: previewH, backgroundColor: "#000" }}>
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
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 8 }}>
              <AppIcon name={mediaKind === "videos" ? "clip" : "image"} size={40} color="rgba(255,255,255,0.65)" />
              <Text style={{ color: "rgba(255,255,255,0.85)" }}>
                {mediaKind === "videos" ? "Select a video to get started" : "Select photos to get started"}
              </Text>
            </View>
          )}
          {hasMedia && !isVideo && media.length > 1 ? (
            <View style={{ position: "absolute", top: 10, right: 10, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>
                {Math.min(page + 1, media.length)}/{media.length}
              </Text>
            </View>
          ) : null}
        </View>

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
          <MediaGrid
            kind={mediaKind}
            multiple={mediaKind === "images"}
            selected={media}
            onChange={setMedia}
          />
        </View>

        {/* Mode switcher */}
        <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 12, alignItems: "center" }}>
          <CreateModeSwitcher active="post" />
        </View>
      </View>
    );
  }

  // ── Step 2: compose (caption, campaign, audience) ───────────────────────────
  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} onPress={() => setStep("pick")}>
          <Text className="text-foreground text-base">Back</Text>
        </Pressable>
        <Text className="font-semibold text-foreground">New post</Text>
        <Pressable hitSlop={8} onPress={post} disabled={!canPost}>
          <Text className="font-bold text-base" style={{ color: canPost ? colors.brand.bright : tc.muted }}>
            {busy ? "Posting…" : "Post"}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        {/* Chosen media summary */}
        {hasMedia ? (
          <View className="flex-row items-center gap-3">
            <View style={{ width: 64, height: 80, borderRadius: 10, overflow: "hidden", backgroundColor: "#000" }}>
              {isVideo ? (
                <VideoPlayer url={media[0].uri} muted style={{ width: "100%", height: "100%" }} />
              ) : (
                <Image source={{ uri: media[0].uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
              )}
            </View>
            <Text className="text-muted">
              {isVideo ? "1 video" : media.length > 1 ? `${media.length} photos` : "1 photo"}
            </Text>
            <Pressable hitSlop={8} className="ml-auto" onPress={() => setStep("pick")}>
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

        {/* Attach campaign */}
        <Pressable
          className="flex-row items-center gap-3 border-t border-b border-border py-4"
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
    </KeyboardAvoidingView>
  );
}
