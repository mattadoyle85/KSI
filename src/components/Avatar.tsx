import { View, Text } from "react-native";
import { Image } from "expo-image";
import Svg, { Defs, LinearGradient, Stop, Circle, Rect } from "react-native-svg";
import { colorFromId, initials } from "@/lib/format";
import { colors } from "@/theme/colors";
import { useThemeColors } from "@/theme/useTheme";
import type { Author } from "@/features/feed/types";

export type AvatarRing = "story" | "seen" | "live" | "brand" | "gold" | "none";
export type AvatarShape = "circle" | "square";

/**
 * Avatar. Uses the author's image when present, otherwise a deterministic
 * brand-tinted placeholder with initials. People are circular; organizations
 * and charities pass `shape="square"` to render as a rounded-corner square (the
 * convention for brand/org logos). `ring` draws a ring around it:
 * - "story": Instagram-style gradient ring (unseen stories) — brand gold→green→mint.
 * - "seen":  a flat muted ring (already-watched stories).
 * - "live":  a solid red ring (live broadcasts).
 * - "brand"/"gold": legacy solid rings kept for back-compat.
 */
export function Avatar({
  author,
  size = 44,
  ring,
  shape = "circle",
}: {
  author: Author;
  size?: number;
  ring?: AvatarRing;
  shape?: AvatarShape;
}) {
  const tc = useThemeColors();
  const hasRing = !!ring && ring !== "none";
  const square = shape === "square";
  // Corner radius: a circle is half the dimension; a rounded square uses ~24%.
  const radiusFor = (dim: number) => (square ? Math.round(dim * 0.24) : dim / 2);
  // Instagram leaves a thin gap between the ring and the photo; the photo
  // shrinks to make room (gap + ring stroke).
  const gap = hasRing ? 6 : 0;
  const inner = size - gap;

  const body = author.avatarUrl ? (
    <Image
      source={{ uri: author.avatarUrl }}
      style={{ width: inner, height: inner, borderRadius: radiusFor(inner) }}
      contentFit="cover"
    />
  ) : (
    <View
      style={{
        width: inner,
        height: inner,
        borderRadius: radiusFor(inner),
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

  if (!hasRing) return body;

  // Gradient (unseen story) ring — drawn as an SVG stroked circle so the ring
  // sweeps the brand gradient the way Instagram's does.
  if (ring === "story") {
    const stroke = 2.5;
    const r = (size - stroke) / 2;
    return (
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size} style={{ position: "absolute" }}>
          <Defs>
            <LinearGradient id="ksi-story-ring" x1="0" y1="1" x2="1" y2="0">
              {colors.story.map((c, i) => (
                <Stop key={i} offset={`${i / (colors.story.length - 1)}`} stopColor={c} />
              ))}
            </LinearGradient>
          </Defs>
          {square ? (
            <Rect
              x={stroke / 2}
              y={stroke / 2}
              width={size - stroke}
              height={size - stroke}
              rx={radiusFor(size)}
              stroke="url(#ksi-story-ring)"
              strokeWidth={stroke}
              fill="none"
            />
          ) : (
            <Circle cx={size / 2} cy={size / 2} r={r} stroke="url(#ksi-story-ring)" strokeWidth={stroke} fill="none" />
          )}
        </Svg>
        {/* Thin background-coloured gap between ring and photo. */}
        <View style={{ width: inner, height: inner, borderRadius: radiusFor(inner), backgroundColor: tc.background, alignItems: "center", justifyContent: "center" }}>
          {body}
        </View>
      </View>
    );
  }

  // Solid rings: seen (muted), live (red), and the legacy brand/gold.
  const ringColor =
    ring === "seen" ? tc.border : ring === "live" ? colors.danger : ring === "gold" ? colors.gold.DEFAULT : colors.brand.DEFAULT;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radiusFor(size),
        borderWidth: ring === "seen" ? 1.5 : 2,
        borderColor: ringColor,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {body}
    </View>
  );
}
