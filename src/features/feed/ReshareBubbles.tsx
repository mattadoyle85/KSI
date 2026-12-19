/**
 * Instagram-style "liked by" cluster: a short row of overlapping avatar bubbles
 * for the people who liked / reshared a post, followed by a "Liked by X and N
 * others" line. Reuses the shared Avatar + Author types — no new data shape.
 */
import { View, Text, Pressable } from "react-native";
import { Avatar } from "@/components/Avatar";
import { useThemeColors } from "@/theme/useTheme";
import { compact } from "@/lib/format";
import type { Author } from "./types";

export function ReshareBubbles({
  people,
  totalLikes,
  onPress,
  /** White text/separators for use over media (Reels-style). Defaults to theme ink. */
  light,
}: {
  people: Author[];
  totalLikes?: number;
  onPress?: () => void;
  light?: boolean;
}) {
  const tc = useThemeColors();
  if (!people.length) return null;

  const shown = people.slice(0, 3);
  const bubble = 22;
  const overlap = 8;
  // Ring colour sits between each bubble so they read as a cluster, not a blur.
  const ringBg = light ? "#000" : tc.background;
  const strong = light ? "#fff" : tc.foreground;
  const soft = light ? "rgba(255,255,255,0.85)" : tc.muted;

  const first = shown[0];
  const others = Math.max(0, (totalLikes ?? people.length) - 1);

  return (
    <Pressable
      className="flex-row items-center gap-2"
      hitSlop={6}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`Liked by ${first.name}${others > 0 ? ` and ${others} others` : ""}`}
    >
      <View style={{ flexDirection: "row", width: bubble + (shown.length - 1) * (bubble - overlap), height: bubble }}>
        {shown.map((a, i) => (
          <View
            key={a.id}
            style={{
              position: "absolute",
              left: i * (bubble - overlap),
              width: bubble + 3,
              height: bubble + 3,
              borderRadius: (bubble + 3) / 2,
              backgroundColor: ringBg,
              alignItems: "center",
              justifyContent: "center",
              zIndex: shown.length - i,
            }}
          >
            <Avatar author={a} size={bubble} />
          </View>
        ))}
      </View>
      <Text style={{ color: soft, fontSize: 13 }} numberOfLines={1}>
        Liked by <Text style={{ color: strong, fontWeight: "600" }}>{first.name}</Text>
        {others > 0 ? (
          <>
            {" and "}
            <Text style={{ color: strong, fontWeight: "600" }}>{compact(others)} others</Text>
          </>
        ) : null}
      </Text>
    </Pressable>
  );
}
