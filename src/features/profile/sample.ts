import type { Author } from "@/features/feed/types";

export type GridPost = { id: string; kind: "image" | "video"; imageUrl?: string; videoUrl?: string };

export type Profile = {
  id: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  bio?: string;
  verified?: boolean;
  posts: number;
  followers: number;
  following: number;
  grid: GridPost[];
};

function grid(n: number, every = 3): GridPost[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `g${i}`,
    kind: i % every === 1 ? "video" : "image",
  }));
}

const OWN: Profile = {
  id: "demo",
  name: "Demo User",
  handle: "you",
  bio: "Following clean water, missions and church planting. Giving where it counts. 🌍",
  posts: 9,
  followers: 128,
  following: 54,
  grid: grid(9),
};

const OTHERS: Record<string, Profile> = {
  u3: {
    id: "u3",
    name: "Davidamritzerromo",
    handle: "davidamritzerromo",
    posts: 2,
    followers: 1,
    following: 0,
    grid: grid(2),
  },
};

export function sampleProfile(id: string, isOwn: boolean): Profile {
  if (isOwn) return OWN;
  return (
    OTHERS[id] ?? {
      id,
      name: id.charAt(0).toUpperCase() + id.slice(1),
      handle: id,
      posts: 6,
      followers: 342,
      following: 88,
      grid: grid(6),
    }
  );
}

export function authorOf(p: Profile): Author {
  return { id: p.id, name: p.name, handle: p.handle, avatarUrl: p.avatarUrl, verified: p.verified };
}
