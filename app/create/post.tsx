import { useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView, Alert, KeyboardAvoidingView, Platform, StyleSheet } from "react-native";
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
import { pickMedia, pickImages, uploadMedia, createPost, type PickedMedia } from "@/features/create/upload";

export default function CreatePost() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const [media, setMedia] = useState<PickedMedia[]>([]);
  const [cw, setCw] = useState(0);
  const [page, setPage] = useState(0);
  const [caption, setCaption] = useState("");
  const [campaign, setCampaign] = useState<string | null>(null);
  const [audience, setAudience] = useState<"Everyone" | "Followers">("Everyone");
  const [busy, setBusy] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);

  const isVideo = media[0]?.type === "video";
  const hasMedia = media.length > 0;
  const canPost = (hasMedia || caption.trim().length > 0) && !busy;

  const addPhotos = async () => {
    try {
      const imgs = await pickImages(10);
      if (imgs.length) setMedia((prev) => [...prev.filter((m) => m.type === "image"), ...imgs].slice(0, 10));
    } catch {
      Alert.alert("Couldn't open your library", "Please allow photo access and try again.");
    }
  };

  const addVideo = async () => {
    try {
      const v = await pickMedia("videos");
      if (v) setMedia([v]);
    } catch {
      Alert.alert("Couldn't open your library", "Please allow photo access and try again.");
    }
  };

  const removeAt = (i: number) => setMedia((prev) => prev.filter((_, j) => j !== i));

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

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} onPress={() => router.back()}>
          <Text className="text-foreground text-base">Cancel</Text>
        </Pressable>
        <Text className="font-semibold text-foreground">New post</Text>
        <Pressable hitSlop={8} onPress={post} disabled={!canPost}>
          <Text className="font-bold text-base" style={{ color: canPost ? colors.brand.bright : tc.muted }}>
            {busy ? "Posting…" : "Post"}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        {/* Media */}
        {hasMedia ? (
          <View className="rounded-2xl overflow-hidden bg-brand-deep" style={{ aspectRatio: 4 / 5 }} onLayout={(e) => setCw(e.nativeEvent.layout.width)}>
            {isVideo ? (
              <VideoPlayer url={media[0]?.uri ?? ""} muted style={{ width: "100%", height: "100%" }} />
            ) : (
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                style={StyleSheet.absoluteFill}
                scrollEventThrottle={16}
                onScroll={(e) => {
                  if (cw > 0) setPage(Math.round(e.nativeEvent.contentOffset.x / cw));
                }}
              >
                {media.map((m, i) => (
                  <Image key={i} source={{ uri: m.uri }} style={{ width: cw || 1, height: "100%" }} contentFit="cover" />
                ))}
              </ScrollView>
            )}

            <Pressable className="absolute top-3 right-3 bg-black/55 rounded-full w-8 h-8 items-center justify-center" accessibilityRole="button" accessibilityLabel="Remove" onPress={() => removeAt(isVideo ? 0 : page)}>
              <AppIcon name="close" size={18} color="#fff" />
            </Pressable>

            {!isVideo && media.length > 1 ? (
              <>
                <View style={{ position: "absolute", top: 12, left: 12, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{page + 1}/{media.length}</Text>
                </View>
                <View pointerEvents="none" style={{ position: "absolute", bottom: 10, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 5 }}>
                  {media.map((_, i) => (
                    <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i === page ? "#fff" : "rgba(255,255,255,0.5)" }} />
                  ))}
                </View>
              </>
            ) : null}

            {!isVideo ? (
              <Pressable className="absolute bottom-3 right-3 bg-black/55 rounded-full pl-2 pr-3 h-8 flex-row items-center gap-1" onPress={addPhotos}>
                <AppIcon name="create" size={14} color="#fff" strokeWidth={3} />
                <Text className="text-white text-xs font-semibold">Add</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View className="rounded-2xl items-center justify-center gap-3 border border-dashed border-border" style={{ aspectRatio: 4 / 5 }}>
            <View className="flex-row gap-8">
              <Pressable className="items-center gap-1" onPress={addPhotos}>
                <AppIcon name="image" size={30} color={colors.brand.bright} />
                <Text className="text-muted text-xs">Photos</Text>
              </Pressable>
              <Pressable className="items-center gap-1" onPress={addVideo}>
                <AppIcon name="clips" size={30} color={colors.brand.bright} />
                <Text className="text-muted text-xs">Video</Text>
              </Pressable>
            </View>
            <Text className="text-muted">Add photos or a video</Text>
          </View>
        )}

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
        <Pressable hitSlop={6} onPress={() => setShowEmoji((v) => !v)} className="self-start py-1" accessibilityRole="button" accessibilityLabel="Emoji">
          <AppIcon name="smile" size={22} color={showEmoji ? colors.brand.bright : tc.muted} />
        </Pressable>
        {showEmoji ? (
          <View className="rounded-2xl overflow-hidden border border-border mb-2">
            <EmojiPicker height={240} onSelect={(e) => setCaption((c) => c + e)} />
          </View>
        ) : null}

        {/* Attach campaign: a mock-up only (posts can't carry a campaign yet) */}
        {env.sampleContent ? <Pressable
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
        </Pressable> : null}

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
