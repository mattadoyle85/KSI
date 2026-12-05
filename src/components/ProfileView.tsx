import { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { compact, colorFromId } from "@/lib/format";
import { authorOf } from "@/features/profile/sample";
import { useProfile } from "@/features/profile/useProfile";
import { useSaved } from "@/features/profile/useSaved";

const VERIFIED_BLUE = "#5b7cf0";

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View className="items-center flex-1">
      <Text className="text-lg font-bold text-text-dark">{compact(n)}</Text>
      <Text className="text-sm text-text-muted">{label}</Text>
    </View>
  );
}

export function ProfileView({ profileId, isOwn }: { profileId: string; isOwn: boolean }) {
  const insets = useSafeAreaInsets();
  const { profile: p, following, toggleFollow } = useProfile(profileId, isOwn);
  const [tab, setTab] = useState<"grid" | "clips" | "saved">("grid");
  const savedPosts = useSaved(isOwn);
  const tabs: ("grid" | "clips" | "saved")[] = isOwn ? ["grid", "clips", "saved"] : ["grid", "clips"];

  return (
    <View className="flex-1 bg-canvas-dark" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12 gap-2">
        {isOwn ? (
          <View className="w-9" />
        ) : (
          <Pressable
            hitSlop={8}
            className="w-9 h-9 items-center justify-center"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          >
            <AppIcon name="back" size={24} color={colors.text.dark} />
          </Pressable>
        )}
        <Text className="flex-1 font-display text-2xl text-text-dark" numberOfLines={1}>
          {p.handle}
        </Text>
        <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center">
          <AppIcon name="share" size={22} color={colors.text.dark} />
        </Pressable>
        <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center">
          <AppIcon name={isOwn ? "settings" : "more"} size={22} color={colors.text.dark} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="px-4 pt-2 gap-4">
          {/* Avatar + stats */}
          <View className="flex-row items-center">
            <Avatar author={authorOf(p)} size={88} />
            <View className="flex-1 flex-row ml-2">
              <Stat n={p.posts} label="posts" />
              <Stat n={p.followers} label="followers" />
              <Stat n={p.following} label="following" />
            </View>
          </View>

          {/* Name + bio */}
          <View className="gap-1">
            <View className="flex-row items-center gap-1">
              <Text className="font-bold text-text-dark text-base">{p.name}</Text>
              {p.verified ? <AppIcon name="verified" size={16} color={VERIFIED_BLUE} filled /> : null}
            </View>
            {p.bio ? <Text className="text-[15px] leading-5 text-text-dark">{p.bio}</Text> : null}
          </View>

          {/* Action button */}
          {isOwn ? (
            <Pressable
              className="border border-brand-100 rounded-full py-2.5 items-center"
              onPress={() => router.push("/profile/edit")}
            >
              <Text className="font-semibold text-text-dark">Edit profile</Text>
            </Pressable>
          ) : (
            <Pressable
              className="rounded-full py-3 items-center"
              style={{
                backgroundColor: following ? "transparent" : colors.brand.bright,
                borderWidth: following ? 1 : 0,
                borderColor: colors.brand[100],
              }}
              onPress={toggleFollow}
            >
              <Text
                className="font-bold text-base"
                style={{ color: following ? colors.text.dark : colors.brand.deep }}
              >
                {following ? "Following" : "Follow"}
              </Text>
            </Pressable>
          )}
        </View>

        {/* Tabs */}
        <View className="flex-row mt-5 border-b border-brand-100">
          {tabs.map((t) => {
            const active = t === tab;
            return (
              <Pressable key={t} className="flex-1 items-center pb-3" onPress={() => setTab(t)}>
                <AppIcon
                  name={t === "grid" ? "grid" : t === "clips" ? "clips" : "bookmark"}
                  size={24}
                  color={active ? colors.text.dark : colors.text.muted}
                  filled={active}
                />
                {active ? (
                  <View
                    className="absolute bottom-0 h-0.5 w-16 rounded-full"
                    style={{ backgroundColor: colors.text.dark }}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {/* Saved grid */}
        {tab === "saved" ? (
          <View className="flex-row flex-wrap">
            {savedPosts.map((s) => {
              const uri = s.thumbnailUrl ?? s.imageUrl;
              return (
                <Pressable key={s.id} className="w-1/3 p-0.5" onPress={() => router.push(`/comments/${s.id}`)}>
                  <View className="aspect-square overflow-hidden items-end p-1.5" style={{ backgroundColor: colorFromId(s.id) + "30" }}>
                    {uri ? (
                      <Image source={{ uri }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" />
                    ) : null}
                    {s.mediaType === "video" ? <AppIcon name="play" size={16} color="#fff" filled /> : null}
                  </View>
                </Pressable>
              );
            })}
            {savedPosts.length === 0 ? (
              <Text className="text-center w-full text-text-muted py-16">No saved posts yet</Text>
            ) : null}
          </View>
        ) : (
        /* Posts grid */
        <View className="flex-row flex-wrap">
          {p.grid.map((g) => (
            <Pressable key={g.id} className="w-1/3 p-0.5" onPress={() => router.push(`/p/${g.id}`)}>
              <View
                className="aspect-square items-end justify-start p-1.5 overflow-hidden"
                style={{ backgroundColor: colorFromId(p.id + g.id) + "40" }}
              >
                {g.imageUrl ? (
                  <Image
                    source={{ uri: g.imageUrl }}
                    style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
                    contentFit="cover"
                  />
                ) : null}
                {g.kind === "video" ? <AppIcon name="play" size={16} color="#fff" filled /> : null}
              </View>
            </Pressable>
          ))}
          {p.grid.length === 0 ? (
            <Text className="text-center w-full text-text-muted py-16">No posts yet</Text>
          ) : null}
        </View>
        )}
      </ScrollView>
    </View>
  );
}
