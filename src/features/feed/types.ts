/**
 * Feed domain types. Shapes are reconstructed from the app's feature set
 * (posts, prayers, campaigns, live streams). Align field names with your own
 * backend as you implement it.
 */
export type Author = {
  id: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  verified?: boolean;
  isLive?: boolean;
};

export type FeedItemBase = {
  id: string;
  author: Author;
  createdAt: string; // ISO
  caption?: string;
  prayerCount: number;
  commentCount: number;
  shareCount: number;
  /** whether the current user has prayed/reacted */
  prayed?: boolean;
  /** whether the current user has bookmarked this */
  saved?: boolean;
};

export type PostItem = FeedItemBase & {
  kind: "post";
  imageUrl?: string;
  /** Multiple images → a swipeable carousel (falls back to imageUrl when 0–1). */
  images?: string[];
  mediaType?: "image" | "video";
  videoUrl?: string;
  thumbnailUrl?: string;
  mediaStatus?: string;
};

export type CampaignItem = FeedItemBase & {
  kind: "campaign";
  campaignId: string;
  title: string;
  goal: number;
  raised: number;
  currency: string;
};

export type LiveItem = FeedItemBase & {
  kind: "live";
  streamId: string;
  title: string;
  viewers: number;
  thumbnailUrl?: string;
};

export type FeedItem = PostItem | CampaignItem | LiveItem;

export type Story = {
  id: string;
  author: Author;
  seen?: boolean;
};
