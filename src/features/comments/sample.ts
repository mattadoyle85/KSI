import type { Author } from "@/features/feed/types";

export type Comment = {
  id: string;
  author: Author;
  text: string;
  time: string;
  likes?: number;
};

const u = (id: string, name: string, handle: string, verified = false): Author => ({ id, name, handle, verified });

/** Seed comments for a few posts; others start empty ("No comments yet."). */
export const COMMENTS: Record<string, Comment[]> = {
  f2: [
    { id: "c1", author: u("u7", "Mary A.", "marya"), text: "Giving now 🙏 so close to the goal!", time: "1h", likes: 4 },
    { id: "c2", author: u("u4", "Living Wells", "livingwells", true), text: "Thank you all — every gift drills deeper 💧", time: "45m", likes: 9 },
    { id: "c3", author: u("u8", "Josiah", "josiah_k"), text: "Sharing with my small group tonight", time: "20m" },
  ],
  f4: [
    { id: "c4", author: u("u9", "Esther N.", "esthern"), text: "Praise God! 🙌", time: "3h", likes: 2 },
  ],
};

export const EMOJI_ROW = ["🙏", "❤️", "🙌", "🔥", "👏", "😇", "🕊️", "✨"];
