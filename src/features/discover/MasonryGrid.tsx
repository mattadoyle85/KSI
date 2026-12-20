/**
 * Masonry Discover grid with staggered entry + endless scroll — a native take on
 * beui.dev's Infinite Masonry (which is web-only: @tanstack/react-virtual +
 * ResizeObserver + DOM). Tiles are packed into columns greedily by height
 * (prefix-stable, so appending never reshuffles what's already shown), each new
 * tile fades/springs up with a small stagger, and nearing the bottom fires
 * onEndReached with skeletons shown while the next page loads.
 *
 * Controlled: the parent owns the (growing) tiles array and paging — pass
 * onEndReached to fetch the next page and `loading` to show skeletons. Without
 * onEndReached it's just a static masonry (the sample/offline fallback).
 */
import { useCallback, useEffect } from "react";
import { Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { MediaThumb } from "@/components/MediaThumb";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { AppIcon } from "@/components/AppIcon";
import { colorFromId } from "@/lib/format";

export type MasonryTile = { key: string; ratio: number; uri?: string; videoUrl?: string; isVideo?: boolean; onPress?: () => void };

const GAP = 8;
const STAGGER = 8; // tiles per cascade window

/** Greedy shortest-column packing (prefix-stable). Returns column index per item. */
function assignColumns(tiles: MasonryTile[], cols: number): number[] {
  const heights = new Array(cols).fill(0);
  return tiles.map((t) => {
    const c = heights.indexOf(Math.min(...heights));
    heights[c] += 1 / Math.max(0.3, t.ratio) + 0.66; // image height + caption-ish
    return c;
  });
}

function Tile({ tile, delay, reduce }: { tile: MasonryTile; delay: number; reduce: boolean }) {
  const body = (
    <Pressable onPress={tile.onPress} style={{ marginBottom: GAP }}>
      <View
        style={{ aspectRatio: 1 / tile.ratio, borderRadius: 14, overflow: "hidden", backgroundColor: colorFromId(tile.key) + "30" }}
      >
        {tile.uri || (tile.isVideo && tile.videoUrl) ? (
          <MediaThumb imageUrl={tile.uri} videoUrl={tile.videoUrl} isVideo={tile.isVideo} />
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <AppIcon name={tile.isVideo ? "clips" : "image"} size={26} color={colorFromId(tile.key)} filled={tile.isVideo} />
          </View>
        )}
        {tile.isVideo ? (
          <View style={{ position: "absolute", top: 8, right: 8 }}>
            <AppIcon name="clips" size={15} color="#fff" filled />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
  if (reduce) return body;
  return <Animated.View entering={FadeInDown.springify().damping(16).mass(0.7).delay(delay)}>{body}</Animated.View>;
}

function Skeleton() {
  const o = useSharedValue(0.4);
  useEffect(() => {
    o.value = withRepeat(withTiming(0.85, { duration: 650, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View className="bg-foreground/10" style={[{ aspectRatio: 0.8, borderRadius: 14, marginBottom: GAP }, style]} />;
}

export function MasonryGrid({
  tiles,
  columns = 2,
  contentPadding = 10,
  onEndReached,
  loading = false,
}: {
  tiles: MasonryTile[];
  columns?: number;
  contentPadding?: number;
  onEndReached?: () => void;
  loading?: boolean;
}) {
  const reduce = useReducedMotion();

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!onEndReached) return;
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 400) onEndReached();
    },
    [onEndReached],
  );

  const colOf = assignColumns(tiles, columns);
  const cols: { tile: MasonryTile; i: number }[][] = Array.from({ length: columns }, () => []);
  tiles.forEach((tile, i) => cols[colOf[i]].push({ tile, i }));

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={{ padding: contentPadding, paddingBottom: contentPadding + 100 }}
    >
      <View style={{ flexDirection: "row", gap: GAP }}>
        {cols.map((col, c) => (
          <View key={c} style={{ flex: 1 }}>
            {col.map(({ tile, i }) => (
              <Tile key={tile.key} tile={tile} delay={reduce ? 0 : (i % STAGGER) * 35} reduce={reduce} />
            ))}
            {loading ? <Skeleton /> : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
