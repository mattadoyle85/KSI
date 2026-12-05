/**
 * Masonry Discover grid with staggered entry + progressive ("infinite") reveal —
 * a native take on beui.dev's Infinite Masonry block (which is web-only:
 * @tanstack/react-virtual + ResizeObserver + DOM). Here tiles are packed into
 * columns greedily by height (prefix-stable, so appending never reshuffles what's
 * already shown), each new tile fades/springs up with a small stagger, and more
 * tiles reveal as you near the bottom with skeletons while they "load".
 *
 * Today it pages through an already-fetched list (reveal in chunks); swap the
 * `onEndReached`/`hasMore` wiring to a cursored endpoint for true endless scroll.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { Image } from "expo-image";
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

export type MasonryTile = { key: string; ratio: number; uri?: string; isVideo?: boolean; onPress?: () => void };

const PAGE = 8;
const INITIAL = 12;
const GAP = 8;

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
        {tile.uri ? (
          <Image source={{ uri: tile.uri }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" transition={200} />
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
  return (
    <Animated.View style={[{ aspectRatio: 0.8, borderRadius: 14, marginBottom: GAP, backgroundColor: "#ffffff22" }, style]} />
  );
}

export function MasonryGrid({ tiles, columns = 2, contentPadding = 10 }: { tiles: MasonryTile[]; columns?: number; contentPadding?: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(INITIAL);
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);

  const hasMore = shown < tiles.length;

  const loadMore = useCallback(() => {
    if (pending.current || loading || !hasMore) return;
    pending.current = true;
    setLoading(true);
    // Simulated page latency; replace with a cursored fetch for true infinite scroll.
    setTimeout(() => {
      setShown((s) => Math.min(s + PAGE, tiles.length));
      setLoading(false);
      pending.current = false;
    }, 500);
  }, [loading, hasMore, tiles.length]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 400) loadMore();
    },
    [loadMore],
  );

  const visible = tiles.slice(0, shown);
  const colOf = assignColumns(visible, columns);
  const cols: { tile: MasonryTile; i: number }[][] = Array.from({ length: columns }, () => []);
  visible.forEach((tile, i) => cols[colOf[i]].push({ tile, i }));

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={{ padding: contentPadding }}
    >
      <View style={{ flexDirection: "row", gap: GAP }}>
        {cols.map((col, c) => (
          <View key={c} style={{ flex: 1 }}>
            {col.map(({ tile, i }) => (
              <Tile key={tile.key} tile={tile} delay={reduce ? 0 : (i % PAGE) * 35} reduce={reduce} />
            ))}
            {loading ? <Skeleton /> : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
