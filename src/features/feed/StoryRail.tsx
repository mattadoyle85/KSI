import { ScrollView, Pressable, StyleSheet, View, Text } from "react-native";
import { router } from "expo-router";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Avatar } from "@/components/Avatar";
import { AppIcon } from "@/components/AppIcon";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import { useMyStory, useSeenStories, isStorySeen } from "@/features/stories/draft";
import type { Author, Story } from "./types";

/** A soft fade at the left/right edge of the rail, so stories melt off the edge
 *  the way Instagram's do rather than hard-cutting. */
function EdgeFade({ side, color }: { side: "left" | "right"; color: string }) {
  const id = `story-fade-${side}`;
  const left = side === "left";
  return (
    <Svg pointerEvents="none" width={28} height="100%" style={[styles.fade, left ? { left: 0 } : { right: 0 }]}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={color} stopOpacity={left ? 1 : 0} />
          <Stop offset="1" stopColor={color} stopOpacity={left ? 0 : 1} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * Horizontal rail of stories at the top of the feed, Instagram-style: your own
 * "Your story" tile with a + to add one comes first, then everyone else's. Live
 * authors get a gold ring + LIVE badge and route to the live room; others open
 * their story.
 */
export function StoryRail({ stories, me }: { stories: Story[]; me?: Author }) {
  const tc = useThemeColors();
  const { has: hasMyStory } = useMyStory();
  useSeenStories(); // re-render the rail when a story is marked seen
  if (!me && !stories.length) return null;
  return (
    <View className="py-3 border-b border-border">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="px-4 gap-4"
      >
        {me ? (
          <Pressable
            className="items-center w-16"
            onPress={() => router.push(hasMyStory ? "/story/me" : "/create/story")}
            accessibilityRole="button"
            accessibilityLabel="Your story"
          >
            <View>
              <Avatar author={me} size={60} ring={hasMyStory ? "story" : "none"} />
              {/* The + badge always opens the creator (even when you already have a story). */}
              <Pressable
                hitSlop={6}
                onPress={() => router.push("/create/story")}
                accessibilityRole="button"
                accessibilityLabel="Add to your story"
                className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full items-center justify-center"
                style={{ backgroundColor: colors.brand.bright, borderWidth: 2, borderColor: tc.background }}
              >
                <AppIcon name="create" size={12} color={colors.brand.deep} strokeWidth={3} />
              </Pressable>
            </View>
            <Text numberOfLines={1} className="text-xs font-medium text-foreground mt-1.5 w-full text-center">
              Your story
            </Text>
          </Pressable>
        ) : null}
        {stories.map((s) => {
          const live = s.author.isLive;
          const seen = s.seen || isStorySeen(s.author.id);
          return (
            <Pressable
              key={s.id}
              className="items-center w-16"
              onPress={() =>
                live
                  ? router.push(`/live/${s.author.id}`)
                  : router.push(`/story/${s.author.id}`)
              }
              accessibilityRole="button"
              accessibilityLabel={`${s.author.name}'s ${live ? "live" : "story"}`}
            >
              <View>
                <Avatar
                  author={s.author}
                  size={60}
                  ring={live ? "live" : seen ? "seen" : "story"}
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
      <EdgeFade side="left" color={tc.background} />
      <EdgeFade side="right" color={tc.background} />
    </View>
  );
}

const styles = StyleSheet.create({
  fade: { position: "absolute", top: 0, bottom: 0 },
});
