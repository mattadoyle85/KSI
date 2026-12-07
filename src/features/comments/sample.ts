import type { Author } from "@/features/feed/types";

export type Comment = {
  id: string;
  author: Author;
  text: string;
  time: string;
  likes?: number;
  /** A red heart beside the time ("❤️ by author") when the post's author liked it. */
  authorLiked?: boolean;
  /** Threaded replies, shown indented under this comment. */
  replies?: Comment[];
};

const u = (id: string, name: string, handle: string, verified = false): Author => ({ id, name, handle, verified });

/** Seed comments for a few posts; others start empty ("No comments yet."). */
export const COMMENTS: Record<string, Comment[]> = {
  f2: [
    {
      id: "c1",
      author: u("u7", "Mary A.", "marya"),
      text: "Giving now 🙏 so close to the goal!",
      time: "1h",
      likes: 4,
      authorLiked: true,
      replies: [
        { id: "c1r1", author: u("u4", "Living Wells", "livingwells", true), text: "@marya amen — thank you 💧", time: "58m", likes: 2 },
      ],
    },
    {
      id: "c2",
      author: u("u4", "Living Wells", "livingwells", true),
      text: "Thank you all — every gift drills deeper 💧",
      time: "45m",
      likes: 9,
      authorLiked: true,
    },
    {
      id: "c3",
      author: u("u8", "Josiah", "josiah_k"),
      text: "Sharing with my small group tonight 🙌",
      time: "20m",
      likes: 1,
      replies: [
        { id: "c3r1", author: u("u7", "Mary A.", "marya"), text: "@josiah_k love that!", time: "18m" },
        { id: "c3r2", author: u("u4", "Living Wells", "livingwells", true), text: "@josiah_k you're a blessing 🙏", time: "15m", likes: 3 },
      ],
    },
  ],
  f4: [
    { id: "c4", author: u("u9", "Esther N.", "esthern"), text: "Praise God! 🙌", time: "3h", likes: 2, authorLiked: true },
  ],
};

export const EMOJI_ROW = ["🙏", "❤️", "🙌", "🔥", "👏", "😇", "🕊️", "✨"];
