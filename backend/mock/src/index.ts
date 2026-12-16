/**
 * KSI mock API — a local, in-memory stand-in for the real backend.
 *
 * It serves the contract the client already speaks (src/lib/api.ts +
 * BACKEND_WORK_PLAN.md) so the Expo app and admin console can develop against a
 * real API before the server exists. Data is in-memory and resets on restart.
 * Dev auth is permissive: any Bearer token (or none) resolves to the demo user.
 *
 * Run:  npm install && npm run dev   (defaults to http://localhost:4000)
 * Point the app at it:  EXPO_PUBLIC_API_URL=http://localhost:4000 (no /KSI base)
 */
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "8mb" }));

const PORT = Number(process.env.PORT ?? 4000);
const now = () => new Date().toISOString();
const id = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;
const img = (seed: string) => `https://picsum.photos/seed/${seed}/720/900`;

// ── Seed data ──────────────────────────────────────────────────────────────
type Author = { id: string; name: string; handle: string; verified?: boolean; isLive?: boolean };
const author = (id: string, name: string, handle: string, verified = false): Author => ({ id, name, handle, verified });

const me = { id: "u_me", name: "Demo User", handle: "you", email: "demo@kingdomseed.test", verified: false, bio: "Giving where it counts.", interests: ["water", "church"] };

const authors: Record<string, Author> = {
  u_me: author("u_me", "Demo User", "you"),
  u_river: author("u_river", "Living River Church", "river", true),
  u_grace: author("u_grace", "Grace Okafor", "grace"),
  u_wells: author("u_wells", "Living Wells", "livingwells", true),
  u_samuel: author("u_samuel", "Samuel Adeyemi", "samuel"),
  u_hope: author("u_hope", "Hope Mission", "hopemission", true),
};

type Post = {
  id: string; kind: "post"; author: Author; createdAt: string; caption: string;
  imageUrl?: string; images?: string[]; mediaType?: "image" | "video"; videoUrl?: string; thumbnailUrl?: string;
  prayerCount: number; commentCount: number; shareCount: number; prayed?: boolean; saved?: boolean;
  likedBy: Set<string>; savedBy: Set<string>;
};
const mkPost = (a: Author, caption: string, opts: Partial<Post> = {}): Post => ({
  id: id("post"), kind: "post", author: a, createdAt: now(), caption,
  imageUrl: opts.imageUrl ?? img(id("i")), images: opts.images, mediaType: opts.mediaType ?? "image", videoUrl: opts.videoUrl, thumbnailUrl: opts.thumbnailUrl,
  prayerCount: opts.prayerCount ?? Math.floor(Math.random() * 120), commentCount: opts.commentCount ?? Math.floor(Math.random() * 20), shareCount: opts.shareCount ?? 0,
  likedBy: new Set(), savedBy: new Set(),
});

const posts: Post[] = [
  mkPost(authors.u_river, "A moment from Sunday's worship. Full stream is up now.", { imageUrl: img("riv1") }),
  mkPost(authors.u_grace, "Clean water reached the village this morning. 300 families, fresh taps. Glory! 💧", { images: [img("gr1"), img("gr2"), img("gr3")] }),
  mkPost(authors.u_samuel, "Baptisms at sunrise by the lake. 42 new believers. What a day.", { imageUrl: img("sam1") }),
  mkPost(authors.u_hope, "Food packs going out across the camp today. Thank you for every gift. 🙏", { imageUrl: img("hope1") }),
  mkPost(authors.u_wells, "Boreholes start next week — your giving made it happen.", { imageUrl: img("well1") }),
];

type Comment = { id: string; postId: string; author: Author; body: string; createdAt: string; parentId?: string; likes: number };
const comments: Comment[] = [
  { id: id("c"), postId: posts[1].id, author: authors.u_hope, body: "Praise God! 🙌", createdAt: now(), likes: 3 },
  { id: id("c"), postId: posts[1].id, author: authors.u_samuel, body: "So moving to see.", createdAt: now(), likes: 1 },
];

type Story = { id: string; author: Author; seen?: boolean; frames: { kind: "image" | "video" | "text"; uri?: string; bg?: [string, string]; text?: string; createdAt: string; expiresAt: string }[] };
const story = (a: Author, seen = false): Story => ({ id: id("st"), author: a, seen, frames: [{ kind: "image", uri: img("st" + a.id), createdAt: now(), expiresAt: new Date(Date.now() + 864e5).toISOString() }] });
const stories: Story[] = [story(authors.u_river), story(authors.u_grace), story(authors.u_samuel, true), story(authors.u_hope)];

type Notification = { id: string; type: "like" | "comment" | "follow" | "gift"; actor: Author; text: string; time: string; unread: boolean; group: string };
const notifications: Notification[] = [
  { id: id("n"), type: "like", actor: authors.u_grace, text: "liked your post", time: "2m", unread: true, group: "today" },
  { id: id("n"), type: "follow", actor: authors.u_samuel, text: "started following you", time: "1h", unread: true, group: "today" },
  { id: id("n"), type: "comment", actor: authors.u_river, text: 'commented: "Amen! 🙏"', time: "5h", unread: false, group: "today" },
  { id: id("n"), type: "gift", actor: authors.u_wells, text: "thanked you for your gift", time: "1d", unread: false, group: "week" },
];

type Charity = { id: string; name: string; country: string; type: string; status: string; stripeAccountId: string | null; chargesEnabled: boolean; payoutsEnabled: boolean; verifiedAt?: string };
const charities: Charity[] = [
  { id: "ch_wells", name: "Living Wells", country: "Kenya", type: "Water / sanitation", status: "approved", stripeAccountId: "acct_demo1", chargesEnabled: true, payoutsEnabled: true, verifiedAt: now() },
  { id: "ch_hope", name: "Hope Mission", country: "Uganda", type: "Relief / food", status: "approved", stripeAccountId: "acct_demo2", chargesEnabled: true, payoutsEnabled: false },
  { id: "ch_dawn", name: "New Dawn Shelter", country: "Ghana", type: "Shelter", status: "pending", stripeAccountId: null, chargesEnabled: false, payoutsEnabled: false },
];

type Campaign = { id: string; charityId: string; title: string; story: string; goalCents: number; raisedCents: number; currency: string; status: string; endsAt?: string };
const campaigns: Campaign[] = [
  { id: "camp_wells", charityId: "ch_wells", title: "Boreholes for Turkana", story: "Fund clean-water boreholes for 300 families.", goalCents: 1200000, raisedCents: 900000, currency: "GBP", status: "active" },
  { id: "camp_food", charityId: "ch_hope", title: "Food packs for the camp", story: "Monthly food relief across the settlement.", goalCents: 500000, raisedCents: 214000, currency: "GBP", status: "active" },
];

type Donation = { id: string; campaignId: string; donorId: string; amountCents: number; currency: string; feeCovered: boolean; anonymous: boolean; status: string; createdAt: string };
const donations: Donation[] = [];
const follows = new Set<string>(); // followeeId the demo user follows
const blocks = new Set<string>();
const reports: { id: string; targetType: string; targetId: string; reason?: string; createdAt: string }[] = [];

// ── Dev auth ─────────────────────────────────────────────────────────────────
declare global { namespace Express { interface Request { userId?: string } } }
app.use((req: Request, _res: Response, next: NextFunction) => {
  // Permissive dev auth: any Bearer (or none) is the demo user.
  req.userId = "u_me";
  next();
});

const ok = (res: Response, body: unknown = { ok: true }) => res.json(body);
const postView = (p: Post, uid: string) => ({
  ...p, prayed: p.likedBy.has(uid), saved: p.savedBy.has(uid), likedBy: undefined, savedBy: undefined,
});

// ── Auth / users ─────────────────────────────────────────────────────────────
app.post("/auth/dev-login", (_req, res) => res.json({ token: "dev-token", user: me }));
app.get("/users/me", (_req, res) => res.json(me));
app.patch("/users/me", (req, res) => { Object.assign(me, req.body ?? {}); res.json(me); });
app.patch("/users/me/interests", (req, res) => { me.interests = req.body?.interests ?? me.interests; res.json({ interests: me.interests }); });

// Saved cards (demo). Real Stripe lives on the server; here we just echo a card.
const mockCards: { id: string; brand: string; last4: string; expMonth: number; expYear: number }[] = [
  { id: "pm_demo1", brand: "visa", last4: "4242", expMonth: 12, expYear: 2030 },
];
app.get("/users/me/payment-methods", (_req, res) => res.json(mockCards));
app.post("/users/me/payment-setup", (_req, res) => res.json({ customerId: "cus_demo", ephemeralKeySecret: "ek_demo_secret", setupIntentClientSecret: "seti_demo_secret" }));
app.delete("/users/me/payment-methods/:id", (req, res) => { const i = mockCards.findIndex((c) => c.id === req.params.id); if (i >= 0) mockCards.splice(i, 1); res.json({ ok: true }); });

app.get("/users/:id/profile", (req, res) => {
  const a = authors[req.params.id] ?? author(req.params.id, "User", req.params.id);
  const mine = posts.filter((p) => p.author.id === a.id);
  res.json({ ...a, bio: "", posts: mine.length, followers: 1 + Math.floor(Math.random() * 400), following: Math.floor(Math.random() * 50), isFollowing: follows.has(a.id), isBlocked: blocks.has(a.id) });
});
app.get("/users/:id/posts", (req, res) => res.json(posts.filter((p) => p.author.id === req.params.id).map((p) => postView(p, req.userId!))));
app.post("/users/:id/follow", (req, res) => {
  const t = req.params.id; follows.has(t) ? follows.delete(t) : follows.add(t);
  res.json({ following: follows.has(t) });
});
app.post("/users/:id/block", (req, res) => { blocks.add(req.params.id); res.json({ blocked: true }); });

// ── Feed / stories ───────────────────────────────────────────────────────────
app.get("/feed", (req, res) => {
  const visible = posts.filter((p) => !blocks.has(p.author.id));
  res.json({ items: visible.map((p) => postView(p, req.userId!)), nextCursor: null });
});
app.get("/clips", (_req, res) => res.json(posts.filter((p) => p.mediaType === "video").map((p) => postView(p, "u_me"))));
app.get("/stories", (_req, res) => res.json(stories.filter((s) => !blocks.has(s.author.id)).map((s) => ({ id: s.id, author: s.author, seen: s.seen }))));
app.get("/stories/:authorId", (req, res) => { const s = stories.find((x) => x.author.id === req.params.authorId); res.json(s?.frames ?? []); });
app.post("/stories", (req, res) => {
  const s: Story = { id: id("st"), author: authors.u_me, frames: [{ ...req.body, createdAt: now(), expiresAt: new Date(Date.now() + 864e5).toISOString() }] };
  stories.unshift(s); res.status(201).json({ id: s.id });
});
app.post("/stories/:id/view", (req, res) => { const s = stories.find((x) => x.id === req.params.id); if (s) s.seen = true; ok(res); });

// ── Posts / comments / reactions ─────────────────────────────────────────────
app.post("/posts", (req, res) => {
  const b = req.body ?? {};
  const p = mkPost(authors.u_me, b.caption ?? "", { imageUrl: b.mediaUrl, images: b.mediaUrls, mediaType: b.mediaType ?? "image", prayerCount: 0, commentCount: 0 });
  posts.unshift(p); res.status(201).json(postView(p, req.userId!));
});
app.get("/posts/:id", (req, res) => { const p = posts.find((x) => x.id === req.params.id); return p ? res.json(postView(p, req.userId!)) : res.status(404).json({ error: "not_found" }); });
app.delete("/posts/:id", (req, res) => { const i = posts.findIndex((x) => x.id === req.params.id); if (i >= 0) posts.splice(i, 1); ok(res); });
app.post("/posts/:id/like", (req, res) => {
  const p = posts.find((x) => x.id === req.params.id); if (!p) return res.status(404).json({ error: "not_found" });
  const uid = req.userId!; p.likedBy.has(uid) ? (p.likedBy.delete(uid), p.prayerCount--) : (p.likedBy.add(uid), p.prayerCount++);
  res.json({ liked: p.likedBy.has(uid), likeCount: p.prayerCount });
});
app.post("/posts/:id/save", (req, res) => {
  const p = posts.find((x) => x.id === req.params.id); if (!p) return res.status(404).json({ error: "not_found" });
  const uid = req.userId!; p.savedBy.has(uid) ? p.savedBy.delete(uid) : p.savedBy.add(uid);
  res.json({ saved: p.savedBy.has(uid) });
});
app.get("/me/saved", (req, res) => res.json(posts.filter((p) => p.savedBy.has(req.userId!)).map((p) => postView(p, req.userId!))));
app.post("/posts/:id/share", (req, res) => { const p = posts.find((x) => x.id === req.params.id); if (p) p.shareCount++; res.json({ shareCount: p?.shareCount ?? 0 }); });
app.get("/posts/:id/comments", (req, res) => res.json(comments.filter((c) => c.postId === req.params.id)));
app.post("/posts/:id/comments", (req, res) => {
  const c: Comment = { id: id("c"), postId: req.params.id, author: authors.u_me, body: req.body?.body ?? "", createdAt: now(), parentId: req.body?.parentId, likes: 0 };
  comments.push(c); const p = posts.find((x) => x.id === req.params.id); if (p) p.commentCount++;
  res.status(201).json(c);
});

// ── Notifications ────────────────────────────────────────────────────────────
app.get("/notifications", (_req, res) => res.json(notifications));
app.get("/notifications/unread-count", (_req, res) => res.json({ count: notifications.filter((n) => n.unread).length }));
app.post("/notifications/read-all", (_req, res) => { notifications.forEach((n) => (n.unread = false)); ok(res); });

// ── Search ───────────────────────────────────────────────────────────────────
app.get("/search", (req, res) => {
  const q = String(req.query.q ?? "").toLowerCase();
  const u = Object.values(authors).filter((a) => a.name.toLowerCase().includes(q) || a.handle.includes(q));
  const c = campaigns.filter((x) => x.title.toLowerCase().includes(q));
  const ch = charities.filter((x) => x.name.toLowerCase().includes(q));
  res.json({ users: u, campaigns: c, charities: ch });
});

// ── Campaigns / charities / giving ───────────────────────────────────────────
app.get("/campaigns", (_req, res) => res.json(campaigns));
app.get("/campaigns/category", (_req, res) => res.json([{ id: "water", label: "Water" }, { id: "church", label: "Church" }, { id: "relief", label: "Relief" }]));
app.get("/campaigns/:id", (req, res) => { const c = campaigns.find((x) => x.id === req.params.id); return c ? res.json(c) : res.status(404).json({ error: "not_found" }); });
app.post("/campaigns/:id/donate", (req, res) => {
  const c = campaigns.find((x) => x.id === req.params.id); if (!c) return res.status(404).json({ error: "not_found" });
  const amountCents = Number(req.body?.amountCents ?? 0);
  const d: Donation = { id: id("don"), campaignId: c.id, donorId: req.userId!, amountCents, currency: c.currency, feeCovered: !!req.body?.feeCovered, anonymous: !!req.body?.anonymous, status: "succeeded", createdAt: now() };
  donations.unshift(d); c.raisedCents += amountCents;
  res.json({ status: "succeeded", chargedCents: amountCents, feeCents: 0, donation: { id: d.id, amount: amountCents / 100, status: "succeeded" } });
});
app.get("/me/donations", (_req, res) => res.json(donations.map((d) => ({ id: d.id, amount: d.amountCents, currency: d.currency, campaignTitle: campaigns.find((c) => c.id === d.campaignId)?.title ?? null, charityName: null, status: d.status, createdAt: d.createdAt }))));
app.get("/charities", (_req, res) => res.json(charities));
app.get("/charities/:id", (req, res) => { const c = charities.find((x) => x.id === req.params.id); return c ? res.json(c) : res.status(404).json({ error: "not_found" }); });

// ── Reports ──────────────────────────────────────────────────────────────────
app.post("/reports", (req, res) => { reports.push({ id: id("rep"), targetType: req.body?.targetType, targetId: req.body?.targetId, reason: req.body?.reason, createdAt: now() }); res.status(201).json({ ok: true }); });

// ── Admin ────────────────────────────────────────────────────────────────────
app.get("/admin/overview", (_req, res) => res.json({
  totalUsers: Object.keys(authors).length, organizations: charities.length,
  orgsPending: charities.filter((c) => c.status === "pending").length,
  totalRaisedCents: campaigns.reduce((s, c) => s + c.raisedCents, 0),
  reportsOpen: reports.length,
}));
app.get("/admin/users", (_req, res) => res.json(Object.values(authors)));
app.get("/admin/organizations", (_req, res) => res.json(charities));
app.get("/admin/posts", (_req, res) => res.json(posts.map((p) => postView(p, "u_me"))));
app.post("/admin/organizations/:id/approve", (req, res) => { const c = charities.find((x) => x.id === req.params.id); if (c) { c.status = "approved"; } res.json(c ?? {}); });
app.post("/admin/organizations/:id/reject", (req, res) => { const c = charities.find((x) => x.id === req.params.id); if (c) { c.status = "rejected"; } res.json(c ?? {}); });
app.delete("/admin/posts/:id", (req, res) => { const i = posts.findIndex((x) => x.id === req.params.id); if (i >= 0) posts.splice(i, 1); ok(res); });

// ── Health ───────────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => res.json({ ok: true, service: "ksi-mock-api", time: now() }));

app.listen(PORT, () => console.log(`KSI mock API → http://localhost:${PORT}`));
