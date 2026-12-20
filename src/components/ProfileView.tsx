import { useState } from "react";
import { ActivityIndicator, View, Text, Pressable, ScrollView, Share, Platform, Alert } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { MediaThumb } from "@/components/MediaThumb";
import { EmptyState, SignInPrompt } from "@/components/EmptyState";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ProfileMenuSheet } from "@/components/ProfileMenuSheet";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { env } from "@/lib/env";
import { compact, colorFromId } from "@/lib/format";
import { authorOf } from "@/features/profile/sample";
import { useProfile } from "@/features/profile/useProfile";
import { useSaved } from "@/features/profile/useSaved";
import { useReshares } from "@/features/profile/useReshares";
import { useTagged } from "@/features/profile/useTagged";
import { startConversation } from "@/features/messages/useMessages";


function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View className="items-center flex-1">
      <Text className="text-lg font-bold text-foreground">{compact(n)}</Text>
      <Text className="text-sm text-muted">{label}</Text>
    </View>
  );
}

export function ProfileView({ profileId, isOwn }: { profileId: string; isOwn: boolean }) {
  const tc = useThemeColors();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const { profile: p, loading, following, toggleFollow } = useProfile(profileId, isOwn);
  const [tab, setTab] = useState<"grid" | "clips" | "reshares" | "tagged" | "saved">("grid");
  const [menuOpen, setMenuOpen] = useState(false);
  const savedPosts = useSaved(isOwn);
  const reshares = useReshares(profileId);
  const tagged = useTagged(profileId);
  // Reshares + Tagged show for everyone (own and others); Saved is own-only and last.
  const tabs: ("grid" | "clips" | "reshares" | "tagged" | "saved")[] = isOwn
    ? ["grid", "clips", "reshares", "tagged", "saved"]
    : ["grid", "clips", "reshares", "tagged"];

  // react-native-web's Alert.alert buttons are a no-op, so confirm via the DOM
  // on web; native keeps the action sheet.
  const confirmSignOut = () => {
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || window.confirm("Sign out? You'll need to sign in again to use your account.")) signOut();
      return;
    }
    Alert.alert("Sign out", "You'll need to sign in again to use your account.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
    ]);
  };

  if (!p) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center px-3 h-12">
          {isOwn ? null : (
            <Pressable
              hitSlop={8}
              className="w-9 h-9 items-center justify-center"
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <AppIcon name="back" size={24} color={tc.foreground} />
            </Pressable>
          )}
        </View>
        {loading ? (
          <ActivityIndicator color={colors.brand.bright} style={{ marginTop: 64 }} />
        ) : user?.id === "guest" ? (
          <SignInPrompt icon="profile" title={isOwn ? "Sign in to see your profile" : "Sign in to see this profile"} />
        ) : (
          <EmptyState icon="profile" title="Profile not available" body="It may have been removed, or we couldn't load it." />
        )}
        {isOwn ? <View className="px-4"><ThemeToggle /></View> : null}
      </View>
    );
  }

  const onShare = () => {
    const url = `https://${env.deepLinkHost}/u/${p.id}`;
    Share.share({ message: `${p.name} (@${p.handle}) on ${env.appName}\n${url}`, url }).catch(() => {});
  };

  // Open (or start) a 1:1 conversation with this person. Offline there's no
  // conversation to create, so fall back to the inbox.
  const onMessage = async () => {
    if (!env.hasBackend) {
      router.push("/messages" as never);
      return;
    }
    try {
      const id = await startConversation(p.id);
      router.push(`/messages/${id}` as never);
    } catch {
      router.push("/messages" as never);
    }
  };

  // Photos and videos live in separate tabs: the grid tab shows photo posts,
  // the clips tab shows video posts, filtered by each post's media type.
  const videoPosts = p.grid.filter((g) => g.kind === "video");
  const photoPosts = p.grid.filter((g) => g.kind !== "video");
  const gridPosts =
    tab === "clips"
      ? videoPosts
      : tab === "reshares"
      ? reshares
      : tab === "tagged"
      ? tagged
      : photoPosts;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center px-3 h-12 gap-2">
        {isOwn ? (
          <View className="w-9" />
        ) : (
          <Pressable
            hitSlop={8}
            className="w-9 h-9 items-center justify-center"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <AppIcon name="back" size={24} color={tc.foreground} />
          </Pressable>
        )}
        <Text className="flex-1 font-display text-2xl text-foreground" numberOfLines={1}>
          {p.handle}
        </Text>
        {isOwn ? (
          <>
            <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" onPress={() => setMenuOpen(true)} accessibilityRole="button" accessibilityLabel="Menu">
              <AppIcon name="menu" size={24} color={tc.foreground} />
            </Pressable>
            <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" onPress={() => router.push("/settings" as never)} accessibilityRole="button" accessibilityLabel="Settings">
              <AppIcon name="settings" size={22} color={tc.foreground} />
            </Pressable>
          </>
        ) : (
          <>
            <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" onPress={onShare} accessibilityRole="button" accessibilityLabel="Share profile">
              <AppIcon name="share" size={22} color={tc.foreground} />
            </Pressable>
            <Pressable hitSlop={8} className="w-9 h-9 items-center justify-center" onPress={onShare} accessibilityRole="button" accessibilityLabel="More options">
              <AppIcon name="more" size={22} color={tc.foreground} />
            </Pressable>
          </>
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }}>
        {/* Centered profile header (Instagram-style): avatar, name, stats and
            the action buttons all centered, with an IG-like capped width. */}
        <View className="px-4 pt-3 items-center gap-4">
          {/* Avatar */}
          <Avatar author={authorOf(p)} size={92} />

          {/* Name + bio */}
          <View className="items-center gap-1">
            <View className="flex-row items-center gap-1">
              <Text className="font-bold text-foreground text-lg" numberOfLines={1}>{p.name}</Text>
              {p.verified ? <VerifiedBadge size={16} /> : null}
            </View>
            {p.bio ? <Text className="text-[15px] leading-5 text-foreground text-center">{p.bio}</Text> : null}
          </View>

          {/* Stats */}
          <View className="flex-row" style={{ width: "100%", maxWidth: 400 }}>
            <Stat n={p.posts} label="posts" />
            <Stat n={p.followers} label="followers" />
            <Stat n={p.following} label="following" />
          </View>

          {/* Action buttons */}
          {isOwn ? (
            <View className="flex-row gap-2" style={{ width: "100%", maxWidth: 400 }}>
              <Pressable
                className="flex-1 border border-border rounded-full py-2.5 items-center"
                onPress={() => router.push("/profile/edit")}
                accessibilityRole="button"
                accessibilityLabel="Edit profile"
              >
                <Text className="font-semibold text-foreground">Edit profile</Text>
              </Pressable>
              <Pressable
                className="flex-1 border border-border rounded-full py-2.5 items-center"
                onPress={onShare}
                accessibilityRole="button"
                accessibilityLabel="Share profile"
              >
                <Text className="font-semibold text-foreground">Share profile</Text>
              </Pressable>
            </View>
          ) : (
            <View className="flex-row gap-2" style={{ width: "100%", maxWidth: 400 }}>
              <Pressable
                className="flex-1 rounded-full py-2.5 items-center"
                style={{
                  backgroundColor: following ? "transparent" : colors.brand.bright,
                  borderWidth: following ? 1 : 0,
                  borderColor: colors.brand[100],
                }}
                onPress={toggleFollow}
                accessibilityRole="button"
                accessibilityLabel={following ? "Following" : "Follow"}
              >
                <Text
                  className="font-bold text-base"
                  style={{ color: following ? tc.foreground : colors.brand.deep }}
                >
                  {following ? "Following" : "Follow"}
                </Text>
              </Pressable>
              <Pressable
                className="flex-1 border border-border rounded-full py-2.5 items-center"
                onPress={onMessage}
                accessibilityRole="button"
                accessibilityLabel="Message"
              >
                <Text className="font-semibold text-foreground">Message</Text>
              </Pressable>
            </View>
          )}

          {isOwn ? <View style={{ width: "100%", maxWidth: 400 }}><ThemeToggle /></View> : null}
        </View>

        {/* Tabs */}
        <View className="flex-row mt-5 border-b border-border">
          {tabs.map((t) => {
            const active = t === tab;
            return (
              <Pressable
                key={t}
                className="flex-1 items-center pb-3"
                onPress={() => setTab(t)}
                accessibilityRole="button"
                accessibilityLabel={t === "grid" ? "Photos" : t === "clips" ? "Videos" : t === "reshares" ? "Reshares" : t === "tagged" ? "Tagged" : "Saved"}
                accessibilityState={{ selected: active }}
              >
                <AppIcon
                  name={t === "grid" ? "grid" : t === "clips" ? "clips" : t === "reshares" ? "repeat" : t === "tagged" ? "usertag" : "bookmark"}
                  size={24}
                  color={active ? tc.foreground : tc.muted}
                  strokeWidth={active ? 2.4 : 2}
                />
                {active ? (
                  <View
                    className="absolute bottom-0 h-0.5 w-16 rounded-full"
                    style={{ backgroundColor: tc.foreground }}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {/* Saved grid */}
        {tab === "saved" ? (
          <View className="flex-row flex-wrap">
            {savedPosts.map((s) => (
              <Pressable key={s.id} className="w-1/3 p-0.5" onPress={() => router.push(`/p/${s.id}`)} accessibilityRole="button" accessibilityLabel="Open post">
                <View className="aspect-square overflow-hidden items-end p-1.5" style={{ backgroundColor: colorFromId(s.id) + "30" }}>
                  <MediaThumb
                    imageUrl={s.imageUrl ?? s.thumbnailUrl}
                    videoUrl={s.videoUrl}
                    isVideo={s.mediaType === "video"}
                  />
                  {s.mediaType === "video" ? <AppIcon name="play" size={16} color="#fff" filled /> : null}
                </View>
              </Pressable>
            ))}
            {savedPosts.length === 0 ? (
              <Text className="text-center w-full text-muted py-16">No saved posts yet</Text>
            ) : null}
          </View>
        ) : (
        /* Photos / videos grid (filtered by the active tab) */
        <View className="flex-row flex-wrap">
          {gridPosts.map((g) => (
            <Pressable key={g.id} className="w-1/3 p-0.5" onPress={() => router.push(`/p/${g.id}`)} accessibilityRole="button" accessibilityLabel="Open post">
              <View
                className="aspect-square items-end justify-start p-1.5 overflow-hidden"
                style={{ backgroundColor: colorFromId(p.id + g.id) + "40" }}
              >
                <MediaThumb imageUrl={g.imageUrl} videoUrl={g.videoUrl} isVideo={g.kind === "video"} />
                {g.kind === "video" ? <AppIcon name="play" size={16} color="#fff" filled /> : null}
              </View>
            </Pressable>
          ))}
          {gridPosts.length === 0 ? (
            <Text className="text-center w-full text-muted py-16">
              {tab === "clips"
                ? "No videos yet"
                : tab === "reshares"
                ? "No reshares yet"
                : tab === "tagged"
                ? "Not tagged in any posts yet"
                : "No photos yet"}
            </Text>
          ) : null}
        </View>
        )}
      </ScrollView>

      {isOwn ? (
        <ProfileMenuSheet
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          onSignOut={confirmSignOut}
          onSaved={() => setTab("saved")}
        />
      ) : null}
    </View>
  );
}
