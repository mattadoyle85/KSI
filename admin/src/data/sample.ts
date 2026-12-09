// Admin seed data — mirrors the app's demo dataset (ksi-app/public/api-snapshot)
// so the console shows the SAME users, charities and posts the app does. This is
// seeded into Firestore on first run (see src/data/store.tsx); real app activity
// replaces it as it comes in. Keep IDs in sync with the app snapshot.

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
  posts: number;
  joined: string; // ISO
};

export type OrgStatus = "approved" | "pending" | "rejected";
export type StripeStatus = "active" | "onboarding" | "restricted" | "none";

// Mirrors a Stripe Connect account's requirements: what the charity still owes
// before charges/payouts enable. Real values come from the Accounts API later.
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
  /** Set when Stripe has paused the account; shown as a warning. */
  disabledReason?: string;
  requirements: Requirement[];
};

/** The standard Connect requirement set, with per-org status overrides. */
function reqs(overrides: Partial<Record<string, ReqStatus>> = {}): Requirement[] {
  const base: [string, ReqStatus][] = [
    ["Business / charity verification document", "complete"],
    ["Representative identity (ID)", "complete"],
    ["Bank account (payout destination)", "complete"],
    ["Tax ID / registration number", "complete"],
    ["Terms of service acceptance", "complete"],
  ];
  return base.map(([label, status]) => ({ label, status: overrides[label] ?? status }));
}

export type PostStatus = "live" | "removed";
export type Post = {
  id: string;
  author: string;
  handle: string;
  caption: string;
  image: string;
  likes: number;
  comments: number;
  reports: number;
  status: PostStatus;
  createdAt: string;
};

// Users — the app's demo accounts (post authors). IDs match the app snapshot.
export const users: User[] = [
  { id: "u_river", name: "Living River Church", handle: "river", email: "river@ksi.test", role: "charity_admin", status: "active", verified: true, posts: 2, joined: "2026-09-19" },
  { id: "u_samuel", name: "Samuel Adeyemi", handle: "samuel", email: "samuel@ksi.test", role: "user", status: "active", verified: false, posts: 2, joined: "2026-11-20" },
  { id: "u_joy", name: "Joy Waters", handle: "joy", email: "joy@ksi.test", role: "user", status: "active", verified: false, posts: 2, joined: "2026-10-11" },
  { id: "u_grace", name: "Grace Okafor", handle: "grace", email: "grace@ksi.test", role: "user", status: "active", verified: false, posts: 3, joined: "2026-11-02" },
  { id: "u_demo", name: "Demo User", handle: "demo", email: "demo@ksi.test", role: "user", status: "active", verified: false, posts: 1, joined: "2026-12-04" },
  { id: "u_hope", name: "Hope Mission", handle: "hope", email: "hope@ksi.test", role: "charity_admin", status: "active", verified: true, posts: 1, joined: "2026-10-22" },
];

// Organizations — the app's charities (charities.json). IDs match the app snapshot.
export const organizations: Organization[] = [
  { id: "24a7ad97-50d4-4672-b498-3bd7023c0601", name: "Kingdom Seed International", country: "US", type: "Relief / missions", status: "approved", stripe: "active", raisedCents: 20000, campaigns: 3, appliedAt: "2026-09-10", stripeAccountId: "acct_1KSIksi…Wx", chargesEnabled: true, payoutsEnabled: true, requirements: reqs() },
  { id: "c0b6deef-32e9-43cb-b7ea-e50fa55d05c6", name: "Demo Ministry", country: "US", type: "General / demo", status: "approved", stripe: "active", raisedCents: 25000, campaigns: 1, appliedAt: "2026-10-15", stripeAccountId: "acct_1Demo…My", chargesEnabled: true, payoutsEnabled: true, requirements: reqs() },
];

// Posts — the app's feed (explore.json). IDs and images match the app snapshot.
export const posts: Post[] = [
  { id: "e57dee4a-c27a-43e7-8d09-2921d087e416", author: "Living River Church", handle: "river", caption: "A moment from Sunday's worship. Full stream is up now.", image: "https://picsum.photos/seed/upl_stub_1zi53n5qpj/720/1280", likes: 0, comments: 0, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "647d8f15-c1f4-4708-aa03-5b81124b0a07", author: "Samuel Adeyemi", handle: "samuel", caption: "Sunrise baptisms by the lake this morning.", image: "https://picsum.photos/seed/upl_stub_1zi53k69tf/720/1280", likes: 0, comments: 0, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "a9363691-7cf0-4af4-8325-8cb6611552b4", author: "Joy Waters", handle: "joy", caption: "The kids singing at the new school. Turn your sound on. 🎶", image: "https://picsum.photos/seed/upl_stub_1zi53hc5x9/720/1280", likes: 0, comments: 0, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "302923de-5591-499f-a45c-e68cd2cd4d58", author: "Grace Okafor", handle: "grace", caption: "Fresh water flowing for the first time — watch their faces. 💧", image: "https://picsum.photos/seed/upl_stub_1zi53cm8st/720/1280", likes: 0, comments: 0, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "c8e31157-6b93-42c2-8e53-730fe266d193", author: "Demo User", handle: "demo", caption: "First time giving live during a stream — incredible to watch the wells campaign climb. 💧", image: "https://picsum.photos/seed/ksi-demo-post/900/900", likes: 4, comments: 2, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "bd8b87bf-5263-4d5f-a291-e9feb876cf99", author: "Grace Okafor", handle: "grace", caption: "Medical outreach: 120 check-ups, free meds, smiles everywhere.", image: "https://picsum.photos/seed/ksi-clinic/900/900", likes: 0, comments: 0, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "124d4bcf-1995-4397-b507-16487255f169", author: "Living River Church", handle: "river", caption: "Sunday service was full. Streaming next week so you can join live.", image: "https://picsum.photos/seed/ksi-church/900/900", likes: 0, comments: 0, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "585e5c64-3d56-4dc2-868f-5999d99151ba", author: "Joy Waters", handle: "joy", caption: "New school roof is on before the rains. The kids cheered. 🏫", image: "https://picsum.photos/seed/ksi-school/900/900", likes: 0, comments: 0, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "577c03c3-9260-4b11-afd8-c8cb2c4da054", author: "Samuel Adeyemi", handle: "samuel", caption: "Baptisms at sunrise by the lake. 42 new believers. What a day.", image: "https://picsum.photos/seed/ksi-lake/900/900", likes: 1, comments: 0, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "a6e8f932-7c52-4749-8c8a-f8b55a8aad6c", author: "Hope Mission", handle: "hope", caption: "Food packs going out across the camp today. Thank you for every gift. 🙏", image: "https://picsum.photos/seed/ksi-food/900/900", likes: 1, comments: 0, reports: 0, status: "live", createdAt: "2026-12-05" },
  { id: "b9e59e91-4df4-4571-b1ec-6c3d1447ca6f", author: "Grace Okafor", handle: "grace", caption: "Clean water reached the village this morning. 300 families, fresh taps. Glory! 💧", image: "https://picsum.photos/seed/ksi-water/900/900", likes: 1, comments: 3, reports: 0, status: "live", createdAt: "2026-12-05" },
];
