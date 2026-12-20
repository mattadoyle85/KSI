// Shared admin-console types. Data is no longer bundled here — the console reads
// live data from the Postgres backend (see src/data/store.tsx + src/lib/api.ts),
// the same dataset the app uses. Seeding is server-side (`backend npm run seed`).

export type Role = "user" | "charity_admin" | "moderator" | "admin";
export type AccountStatus = "active" | "suspended" | "pending";

export type User = {
  id: string;
  name: string;
  handle: string;
  email: string;
  role: Role;
  status: AccountStatus;
  verified: boolean;
  avatarUrl: string | null;
  posts: number;
  joined: string; // ISO date (YYYY-MM-DD)
};

export type OrgStatus = "approved" | "pending" | "rejected";
export type StripeStatus = "active" | "onboarding" | "restricted" | "none";

// Mirrors a Stripe Connect account's requirements: what the charity still owes
// before charges/payouts enable. Not yet sourced from Postgres — the backend
// exposes the charges/payouts flags instead, so this is currently always empty.
export type ReqStatus = "complete" | "due" | "past_due" | "pending";
export type Requirement = { label: string; status: ReqStatus };

export type Organization = {
  id: string;
  name: string;
  country: string;
  type: string;
  status: OrgStatus;
  stripe: StripeStatus;
  raisedCents: number;
  campaigns: number;
  appliedAt: string;
  /** Stripe Connect account id (null until onboarding starts). */
  stripeAccountId: string | null;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  /** Icon/logo and hero/banner image URLs (null until uploaded). */
  logoUrl: string | null;
  heroUrl: string | null;
  /** Set when Stripe has paused the account; shown as a warning. */
  disabledReason?: string;
  requirements: Requirement[];
};

export type CampaignStatus = "active" | "paused" | "ended";
export type Campaign = {
  id: string;
  title: string;
  charityId: string;
  charityName: string;
  goalCents: number;
  raisedCents: number;
  currency: string;
  status: CampaignStatus | string;
  /** True when this is the charity's MAIN campaign (the default Give target). */
  isPrimary: boolean;
  createdAt: string;
};

export type PostStatus = "live" | "removed";
export type Post = {
  id: string;
  author: string;
  handle: string;
  caption: string;
  image: string;
  mediaType?: "image" | "video" | null;
  boosted?: boolean;
  likes: number;
  comments: number;
  reports: number;
  status: PostStatus;
  createdAt: string;
};

export type StreamStatus = "starting" | "live" | "ended";
export type Stream = {
  id: string;
  title: string;
  status: StreamStatus;
  host: string;
  hostHandle: string;
  viewers: number;
  startedAt: string;
  endedAt: string | null;
};
