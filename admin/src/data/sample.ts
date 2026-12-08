// Sample admin data — shaped like the backend /admin endpoints will return
// (see BACKEND_PLAN.md / BACKEND_WORK_PLAN.md). Swap for real fetches later.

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

const img = (seed: string) => `https://picsum.photos/seed/${seed}/400/400`;

export const users: User[] = [
  { id: "u1", name: "Grace Okafor", handle: "grace", email: "grace@example.com", role: "user", status: "active", verified: false, posts: 12, joined: "2026-11-02" },
  { id: "u2", name: "Living Wells", handle: "livingwells", email: "team@livingwells.org", role: "charity_admin", status: "active", verified: true, posts: 48, joined: "2026-09-15" },
  { id: "u3", name: "Samuel Adeyemi", handle: "samuel", email: "sam@example.com", role: "user", status: "active", verified: false, posts: 7, joined: "2026-11-20" },
  { id: "u4", name: "Hope Chapel", handle: "hopechapel", email: "admin@hopechapel.org", role: "charity_admin", status: "active", verified: true, posts: 31, joined: "2026-08-30" },
  { id: "u5", name: "Joy Waters", handle: "joy", email: "joy@example.com", role: "moderator", status: "active", verified: false, posts: 22, joined: "2026-07-11" },
  { id: "u6", name: "Daniel Okafor", handle: "danielo", email: "daniel@example.com", role: "user", status: "suspended", verified: false, posts: 3, joined: "2026-12-01" },
  { id: "u7", name: "Ruth A.", handle: "ruth_a", email: "ruth@example.com", role: "user", status: "active", verified: false, posts: 15, joined: "2026-10-05" },
  { id: "u8", name: "Esther N.", handle: "esthern", email: "esther@example.com", role: "user", status: "pending", verified: false, posts: 0, joined: "2026-12-06" },
  { id: "u9", name: "River Church", handle: "riverchurch", email: "hello@riverchurch.org", role: "charity_admin", status: "active", verified: true, posts: 26, joined: "2026-06-19" },
  { id: "u10", name: "Mary A.", handle: "marya", email: "mary@example.com", role: "user", status: "active", verified: false, posts: 9, joined: "2026-11-28" },
  { id: "u11", name: "Matt Doyle", handle: "matt", email: "matt@buildarray.com", role: "admin", status: "active", verified: true, posts: 2, joined: "2026-06-01" },
  { id: "u12", name: "Hope Mission", handle: "hopemission", email: "contact@hopemission.org", role: "charity_admin", status: "active", verified: true, posts: 18, joined: "2026-10-22" },
];

export const organizations: Organization[] = [
  { id: "o1", name: "Living Wells", country: "Kenya", type: "Water / sanitation", status: "approved", stripe: "active", raisedCents: 4820000, campaigns: 3, appliedAt: "2026-09-10", stripeAccountId: "acct_1PQ…Lw", chargesEnabled: true, payoutsEnabled: true, requirements: reqs() },
  { id: "o2", name: "Hope Chapel", country: "Nigeria", type: "Church", status: "approved", stripe: "active", raisedCents: 1290000, campaigns: 2, appliedAt: "2026-08-21", stripeAccountId: "acct_1PR…Hc", chargesEnabled: true, payoutsEnabled: true, requirements: reqs() },
  { id: "o3", name: "River Church", country: "UK", type: "Church", status: "approved", stripe: "onboarding", raisedCents: 365000, campaigns: 1, appliedAt: "2026-06-12", stripeAccountId: "acct_1PS…Rk", chargesEnabled: true, payoutsEnabled: false, requirements: reqs({ "Bank account (payout destination)": "due", "Tax ID / registration number": "due" }) },
  { id: "o4", name: "Hope Mission", country: "Uganda", type: "Relief / food", status: "approved", stripe: "active", raisedCents: 2140000, campaigns: 4, appliedAt: "2026-10-15", stripeAccountId: "acct_1PT…Ug", chargesEnabled: true, payoutsEnabled: false, disabledReason: "A verification document is past due", requirements: reqs({ "Representative identity (ID)": "past_due", "Business / charity verification document": "pending" }) },
  { id: "o5", name: "New Dawn Shelter", country: "Ghana", type: "Shelter", status: "pending", stripe: "none", raisedCents: 0, campaigns: 0, appliedAt: "2026-12-05", stripeAccountId: null, chargesEnabled: false, payoutsEnabled: false, requirements: reqs({ "Business / charity verification document": "due", "Representative identity (ID)": "due", "Bank account (payout destination)": "due", "Tax ID / registration number": "due", "Terms of service acceptance": "due" }) },
  { id: "o6", name: "Bright Futures", country: "Kenya", type: "Education", status: "pending", stripe: "none", raisedCents: 0, campaigns: 0, appliedAt: "2026-12-06", stripeAccountId: null, chargesEnabled: false, payoutsEnabled: false, requirements: reqs({ "Business / charity verification document": "due", "Representative identity (ID)": "due", "Bank account (payout destination)": "due", "Tax ID / registration number": "due", "Terms of service acceptance": "due" }) },
  { id: "o7", name: "QuickCash Loans", country: "—", type: "Unverified / flagged", status: "rejected", stripe: "none", raisedCents: 0, campaigns: 0, appliedAt: "2026-11-30", stripeAccountId: null, chargesEnabled: false, payoutsEnabled: false, requirements: reqs({ "Business / charity verification document": "due", "Representative identity (ID)": "due", "Bank account (payout destination)": "due", "Tax ID / registration number": "due", "Terms of service acceptance": "due" }) },
];

export const posts: Post[] = [
  { id: "p1", author: "Demo User", handle: "you", caption: "First time giving live during a stream — incredible to watch the wells campaign climb. 💧", image: img("padm1"), likes: 4, comments: 2, reports: 0, status: "live", createdAt: "2026-12-04" },
  { id: "p2", author: "Grace Okafor", handle: "grace", caption: "Medical outreach: 120 check-ups, free meds, smiles everywhere.", image: img("padm2"), likes: 38, comments: 6, reports: 0, status: "live", createdAt: "2026-12-04" },
  { id: "p3", author: "QuickCash Loans", handle: "quickcash", caption: "💰 Guaranteed returns! DM now to invest, limited spots!!", image: img("padm3"), likes: 1, comments: 0, reports: 5, status: "live", createdAt: "2026-12-06" },
  { id: "p4", author: "Living Wells", handle: "livingwells", caption: "Clean water reached the village this morning. 300 families, fresh taps. Glory! 💧", image: img("padm4"), likes: 210, comments: 44, reports: 0, status: "live", createdAt: "2026-12-03" },
  { id: "p5", author: "Daniel Okafor", handle: "danielo", caption: "This account is spamming the same link everywhere.", image: img("padm5"), likes: 0, comments: 1, reports: 3, status: "live", createdAt: "2026-12-05" },
  { id: "p6", author: "Hope Mission", handle: "hopemission", caption: "Food packs going out across the camp today. Thank you for every gift. 🙏", image: img("padm6"), likes: 96, comments: 12, reports: 0, status: "live", createdAt: "2026-12-02" },
  { id: "p7", author: "Samuel Adeyemi", handle: "samuel", caption: "Baptisms at sunrise by the lake. 42 new believers. What a day.", image: img("padm7"), likes: 150, comments: 20, reports: 0, status: "live", createdAt: "2026-12-04" },
  { id: "p8", author: "Anonymous", handle: "unknown", caption: "Offensive content reported by multiple users.", image: img("padm8"), likes: 0, comments: 0, reports: 8, status: "removed", createdAt: "2026-12-01" },
];

// Overview metrics
export const overview = {
  totalUsers: 4820,
  usersPrev: 4510,
  organizations: 36,
  orgsPending: 2,
  totalRaisedCents: 1086500000,
  raisedPrevCents: 942000000,
  reportsOpen: 7,
  reportsPrev: 11,
};

// Donations over the last 14 days (cents), for the overview chart.
export const donationsSeries = [
  180000, 220000, 160000, 240000, 310000, 290000, 350000, 280000, 420000, 390000, 460000, 510000, 480000, 560000,
];
