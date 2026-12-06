import { useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView, Alert, KeyboardAvoidingView, Platform } from "react-native";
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
import { pickMedia, uploadVideo, uploadImage, createPost, type PickedMedia } from "@/features/create/upload";

export default function CreatePost() {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [caption, setCaption] = useState("");
  const [campaign, setCampaign] = useState<string | null>(null);
  const [audience, setAudience] = useState<"Everyone" | "Followers">("Everyone");
  const [busy, setBusy] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);

  const hasMedia = !!media;
  const canPost = (hasMedia || caption.trim().length > 0) && !busy;

  const addMedia = async () => {
    try {
      const picked = await pickMedia("all");
      if (picked) setMedia(picked);
    } catch {
      Alert.alert("Couldn't open your library", "Please allow photo access and try again.");
    }
  };

  const post = async () => {
    if (!env.hasBackend) {
      Alert.alert("Demo", "Connect a backend to publish posts.", [{ text: "OK", onPress: () => router.back() }]);
      return;
    }
    setBusy(true);
    try {
      if (media?.type === "video") {
        const uploadId = await uploadVideo(media);
        await createPost({ caption: caption.trim() || undefined, uploadId, visibility: audience === "Everyone" ? "public" : "followers" });
      } else if (media?.type === "image") {
        const url = await uploadImage(media);
        await createPost({ caption: caption.trim() || undefined, mediaUrl: url, mediaType: "image" });
      } else {
        await createPost({ caption: caption.trim() || undefined });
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
        {media ? (
          <View className="rounded-2xl overflow-hidden bg-brand-deep" style={{ aspectRatio: 4 / 5 }}>
            {media.type === "video" ? (
              <VideoPlayer url={media.uri} muted style={{ width: "100%", height: "100%" }} />
            ) : (
              <Image source={{ uri: media.uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            )}
            <Pressable className="absolute top-3 right-3 bg-black/55 rounded-full w-8 h-8 items-center justify-center" onPress={() => setMedia(null)}>
              <AppIcon name="close" size={18} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <Pressable
            className="rounded-2xl items-center justify-center gap-3 border border-dashed border-border"
            style={{ aspectRatio: 4 / 5 }}
            onPress={addMedia}
          >
            <View className="flex-row gap-6">
              <View className="items-center gap-1">
                <AppIcon name="image" size={30} color={colors.brand.bright} />
                <Text className="text-muted text-xs">Photo</Text>
              </View>
              <View className="items-center gap-1">
                <AppIcon name="clips" size={30} color={colors.brand.bright} />
                <Text className="text-muted text-xs">Video</Text>
              </View>
            </View>
            <Text className="text-muted">Add a photo or video</Text>
          </Pressable>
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
