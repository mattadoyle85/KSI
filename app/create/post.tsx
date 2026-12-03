import { useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { sampleCampaign } from "@/features/give/sampleCampaigns";

export default function CreatePost() {
  const insets = useSafeAreaInsets();
  const [hasMedia, setHasMedia] = useState(false);
  const [caption, setCaption] = useState("");
  const [campaign, setCampaign] = useState<string | null>(null);
  const [audience, setAudience] = useState<"Everyone" | "Followers">("Everyone");

  const canPost = hasMedia || caption.trim().length > 0;

  const post = () => {
    Alert.alert("Posted (demo)", "In a real build this uploads your media and creates the post via your backend.", [
      { text: "OK", onPress: () => router.back() },
    ]);
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-canvas-dark" behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} onPress={() => router.back()}>
          <Text className="text-text-dark text-base">Cancel</Text>
        </Pressable>
        <Text className="font-semibold text-text-dark">New post</Text>
        <Pressable hitSlop={8} onPress={post} disabled={!canPost}>
          <Text className="font-bold text-base" style={{ color: canPost ? colors.brand.bright : colors.text.muted }}>
            Post
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        {/* Media */}
        {hasMedia ? (
          <View className="rounded-2xl overflow-hidden bg-brand-deep" style={{ aspectRatio: 4 / 5 }}>
            <View className="flex-1 items-center justify-center" style={{ backgroundColor: "#15241c" }}>
              <AppIcon name="image" size={48} color={colors.text.muted} />
            </View>
            <Pressable className="absolute top-3 right-3 bg-black/55 rounded-full w-8 h-8 items-center justify-center" onPress={() => setHasMedia(false)}>
              <AppIcon name="close" size={18} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <Pressable
            className="rounded-2xl items-center justify-center gap-3 border border-dashed border-brand-100"
            style={{ aspectRatio: 4 / 5 }}
            onPress={() => setHasMedia(true)}
          >
            <View className="flex-row gap-6">
              <View className="items-center gap-1">
                <AppIcon name="image" size={30} color={colors.brand.bright} />
                <Text className="text-text-muted text-xs">Photo</Text>
              </View>
              <View className="items-center gap-1">
                <AppIcon name="camera" size={30} color={colors.brand.bright} />
                <Text className="text-text-muted text-xs">Camera</Text>
              </View>
            </View>
            <Text className="text-text-muted">Add a photo or video</Text>
          </Pressable>
        )}

        {/* Caption */}
        <TextInput
          className="text-[15px] text-text-dark min-h-[60px]"
          style={{ textAlignVertical: "top" }}
          multiline
          placeholder="Write a caption…"
          placeholderTextColor={colors.text.muted}
          value={caption}
          onChangeText={setCaption}
        />

        {/* Attach campaign */}
        <Pressable
          className="flex-row items-center gap-3 border-t border-b border-brand-100 py-4"
          onPress={() => setCampaign((c) => (c ? null : "camp-6"))}
        >
          <AppIcon name="give" size={22} color={colors.gold.DEFAULT} />
          <View className="flex-1">
            <Text className="font-semibold text-text-dark">Attach a campaign</Text>
            <Text className="text-sm text-text-muted">
              {campaign ? sampleCampaign(campaign).title : "Let people give from this post"}
            </Text>
          </View>
          {campaign ? (
            <View className="w-6 h-6 rounded-md items-center justify-center bg-gold">
              <AppIcon name="check" size={16} color="#0a1410" />
            </View>
          ) : (
            <AppIcon name="chevron" size={18} color={colors.text.muted} />
          )}
        </Pressable>

        {/* Audience */}
        <Pressable
          className="flex-row items-center gap-3"
          onPress={() => setAudience((a) => (a === "Everyone" ? "Followers" : "Everyone"))}
        >
          <AppIcon name="globe" size={22} color={colors.text.dark} />
          <Text className="flex-1 font-semibold text-text-dark">Who can see this</Text>
          <Text className="text-text-muted">{audience}</Text>
          <AppIcon name="chevron" size={18} color={colors.text.muted} />
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
