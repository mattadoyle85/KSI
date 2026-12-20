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
  /** Whether the viewer already follows this author (feed drives the Follow pill). */
  isFollowing?: boolean;
  /** When the author is connected to a charity, the campaign a "Give" button for their posts sends to (their charity's main campaign). */
  giveCampaignId?: string;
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
  /** whether the current user has reposted/reshared this */
  reshared?: boolean;
  /** whether the current user has bookmarked this */
  saved?: boolean;
  /**
   * A sample of the people who liked/reshared this post, newest first — used to
   * render the Instagram-style overlapping "liked by" avatar cluster. Optional:
   * when the backend doesn't supply it yet the cluster is simply omitted.
   * TODO(backend): populate from the like/reshare feed (e.g. GET /posts/:id/likers?limit=3).
   */
  likedBy?: Author[];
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
  /**
   * A campaign this post is raising for, when attached. Drives the donation
   * action in the action rail (tapping opens the in-app give flow) — a post can
   * carry a campaign/org without being a standalone campaign card.
   */
  campaignId?: string;
  /** Topic slugs (see TOPICS) this post is tagged with; drives the Topics feed. */
  tags?: string[];
  /**
   * Intrinsic media pixel dimensions, when the backend knows them. The feed uses
   * these to pick the layout (portrait → Reels-style right rail, square/landscape
   * → actions along the bottom) without waiting for the image to load. When
   * absent the ratio is measured from the image's onLoad instead.
   */
  mediaWidth?: number;
  mediaHeight?: number;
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
