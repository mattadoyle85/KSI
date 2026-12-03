import type { Author } from "@/features/feed/types";

export type Tile = { id: string; ratio: number; kind: "image" | "video" | "carousel" };

const RATIOS = [1, 1.25, 1.5, 0.85, 1.1, 1.35];
const KINDS: Tile["kind"][] = ["image", "video", "image", "carousel", "image", "image"];

export const sampleTiles: Tile[] = Array.from({ length: 16 }, (_, i) => ({
  id: `t${i}`,
  ratio: RATIOS[i % RATIOS.length],
  kind: KINDS[i % KINDS.length],
}));

/** Greedy shortest-column packing into `cols` columns. */
export function packColumns(tiles: Tile[], cols: number): Tile[][] {
  const columns: Tile[][] = Array.from({ length: cols }, () => []);
  const heights = new Array(cols).fill(0);
  for (const t of tiles) {
    const c = heights.indexOf(Math.min(...heights));
    columns[c].push(t);
    heights[c] += t.ratio;
  }
  return columns;
}

export type DiscoverCharity = Author & { followers: number };

export const sampleCharities: DiscoverCharity[] = [
  { id: "lw", name: "Living Wells", handle: "livingwells", verified: true, followers: 12400 },
  { id: "hope", name: "Hope Chapel", handle: "hopechapel", verified: true, followers: 8700 },
  { id: "cc", name: "Centrum Chrześcijańskie Wiara", handle: "ccwiara", verified: true, followers: 2100 },
  { id: "sos", name: "SOS Kids Festival", handle: "soskids", verified: true, followers: 5600 },
  { id: "field", name: "Field of Hope", handle: "fieldofhope", verified: true, followers: 3400 },
];
