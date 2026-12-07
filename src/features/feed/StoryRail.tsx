import { ScrollView, Pressable, View, Text } from "react-native";
import { router } from "expo-router";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import type { Author, Story } from "./types";

/**
 * Horizontal rail of stories at the top of the feed, Instagram-style: your own
 * "Your story" tile with a + to add one comes first, then everyone else's. Live
 * authors get a gold ring + LIVE badge and route to the live room; others open
 * their story.
 */
export function StoryRail({ stories, me }: { stories: Story[]; me?: Author }) {
  const tc = useThemeColors();
  if (!me && !stories.length) return null;
  return (
    <View className="py-3 border-b border-border">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="px-4 gap-4"
      >
        {me ? (
          <Pressable className="items-center w-16" onPress={() => router.push("/create/post")}>
            <View>
              <Avatar author={me} size={60} ring="none" />
              <View
                className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full items-center justify-center"
                style={{ backgroundColor: colors.brand.bright, borderWidth: 2, borderColor: tc.background }}
              >
                <AppIcon name="create" size={12} color={colors.brand.deep} strokeWidth={3} />
              </View>
            </View>
            <Text numberOfLines={1} className="text-xs font-medium text-foreground mt-1.5 w-full text-center">
              Your story
            </Text>
          </Pressable>
        ) : null}
        {stories.map((s) => {
          const live = s.author.isLive;
          return (
            <Pressable
              key={s.id}
              className="items-center w-16"
              onPress={() =>
                live
                  ? router.push(`/live/${s.author.id}`)
                  : router.push(`/story/${s.author.id}`)
              }
            >
              <View>
                <Avatar
                  author={s.author}
                  size={60}
                  ring={live ? "gold" : s.seen ? "none" : "brand"}
                />
                {live ? (
                  <View className="absolute -bottom-1 self-center bg-danger px-1.5 rounded-full">
                    <Text className="text-white text-[9px] font-bold tracking-wide">
                      LIVE
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                className="text-xs font-medium text-foreground mt-1.5 w-full text-center"
              >
                {s.author.name.split(" ")[0]}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
