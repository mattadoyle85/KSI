import { useEffect, useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView, Alert, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors, useThemeMode } from "@/theme/useTheme";
import { api } from "@/lib/api";
import { env } from "@/lib/env";
import { useAuth } from "@/lib/auth";
import { pickMedia, uploadImage } from "@/features/create/upload";

type Me = { id: string; name?: string; bio?: string; avatarUrl?: string };

export default function EditProfile() {
  const tc = useThemeColors();
  const { scheme } = useThemeMode();
  const insets = useSafeAreaInsets();
  const { user, patchUser, refreshUser } = useAuth();
  // Prefill from the known user so the form is never blank, even with no backend.
  const [name, setName] = useState(user?.name ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(user?.avatarUrl);
  const [loading, setLoading] = useState(env.apiConfigured);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Only a real backend has canonical values to fetch; otherwise keep the prefill.
    if (!env.apiConfigured) return;
    api
      .get<Me>("/users/me")
      .then((me) => {
        setName(me.name ?? "");
        setBio(me.bio ?? "");
        setAvatarUrl(me.avatarUrl);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const changePhoto = async () => {
    if (!env.apiConfigured) {
      Alert.alert("Demo", "Connect a backend to change your photo.");
      return;
    }
    try {
      const picked = await pickMedia("images");
      if (!picked) return;
      setBusy(true);
      const url = await uploadImage(picked);
      setAvatarUrl(url);
    } catch {
      Alert.alert("Couldn't update photo", "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const payload = { name: name.trim(), bio, avatarUrl };
    // No real backend configured (pure demo/snapshot): a PATCH would never
    // resolve and hang on "Saving…". Reflect the change locally and be honest.
    if (!env.apiConfigured) {
      patchUser(payload);
      Alert.alert("Preview only", "Connect a backend to save your profile. Your changes show here for now but won't persist yet.");
      router.back();
      return;
    }
    setBusy(true);
    try {
      await api.patch("/users/me", payload);
      patchUser(payload); // instant reflect; refreshUser pulls the canonical row
      await refreshUser();
      router.back();
    } catch {
      setBusy(false);
      Alert.alert("Couldn't save", "Please try again.");
    }
  };

  const author = { id: user?.id ?? "me", name: name || user?.name || "You", handle: "you", avatarUrl };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 h-12">
        <Pressable hitSlop={8} onPress={() => router.back()}>
          <Text className="text-foreground text-base">Cancel</Text>
        </Pressable>
        <Text className="font-semibold text-foreground">Edit profile</Text>
        <Pressable hitSlop={8} onPress={save} disabled={busy}>
          <Text className="font-bold text-base" style={{ color: busy ? tc.muted : colors.brand.bright }}>
            {busy ? "Saving…" : "Save"}
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.brand.bright} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 20 }}>
          {/* Avatar */}
          <View className="items-center gap-2">
            <Avatar author={author} size={88} />
            <Pressable onPress={changePhoto} disabled={busy}>
              <Text className="font-semibold text-accentText">Change photo</Text>
            </Pressable>
          </View>

          {/* Name */}
          <View className="gap-1.5">
            <Text className="text-sm text-muted">Name</Text>
            <TextInput
              className="bg-foreground/5 border border-border rounded-xl px-4 h-12 text-foreground"
              placeholder="Your name"
              placeholderTextColor={tc.muted}
              value={name}
              onChangeText={setName}
              keyboardAppearance={scheme}
            />
          </View>

          {/* Bio */}
          <View className="gap-1.5">
            <Text className="text-sm text-muted">Bio</Text>
            <TextInput
              className="bg-foreground/5 border border-border rounded-xl px-4 py-3 text-foreground min-h-[88px]"
              style={{ textAlignVertical: "top" }}
              multiline
              maxLength={160}
              placeholder="Tell people what you care about"
              placeholderTextColor={tc.muted}
              value={bio}
              onChangeText={setBio}
              keyboardAppearance={scheme}
            />
            <Text className="text-right text-xs text-muted">{bio.length}/160</Text>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
