import { View, Text } from "react-native";
import { Image } from "expo-image";
import { colorFromId, initials } from "@/lib/format";
import type { Author } from "@/features/feed/types";

/**
 * Round avatar. Uses the author's image when present, otherwise a deterministic
 * brand-tinted placeholder with initials. `ring` draws a brand/gold ring
 * (used for stories / live).
 */
export function Avatar({
  author,
  size = 44,
  ring,
}: {
  author: Author;
  size?: number;
  ring?: "brand" | "gold" | "none";
}) {
  const inner = size - (ring && ring !== "none" ? 6 : 0);
  const body = author.avatarUrl ? (
    <Image
      source={{ uri: author.avatarUrl }}
      style={{ width: inner, height: inner, borderRadius: inner / 2 }}
      contentFit="cover"
    />
  ) : (
    <View
      style={{
        width: inner,
        height: inner,
        borderRadius: inner / 2,
        backgroundColor: colorFromId(author.id),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "white", fontFamily: "Figtree_700Bold", fontSize: inner * 0.38 }}>
        {initials(author.name)}
      </Text>
    </View>
  );

  if (!ring || ring === "none") return body;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: ring === "gold" ? "#c9a227" : "#1f7a4d",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {body}
    </View>
  );
}
