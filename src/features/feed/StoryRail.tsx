import { ScrollView, Pressable, View, Text } from "react-native";
import { router } from "expo-router";
import { Avatar } from "@/components/Avatar";
import type { Story } from "./types";

/**
 * Horizontal rail of stories at the top of the feed. Live authors get a gold
 * ring + LIVE badge and route to the live room; others open their profile.
 */
export function StoryRail({ stories }: { stories: Story[] }) {
  if (!stories.length) return null;
  return (
    <View className="py-3 border-b border-brand-100 dark:border-brand-dark">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="px-4 gap-4"
      >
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
                className="text-xs font-medium text-text-light dark:text-text-dark mt-1.5 w-full text-center"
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
