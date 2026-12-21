// Live admin data, backed by the KSI Postgres backend (same dataset as the app).
// Reads GET /admin/{users,organizations,campaigns,posts} and writes through the
// admin mutation endpoints. There's no realtime channel, so the console fetches
// on mount and refetches after each mutation (and via the header Refresh button).
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  api,
  ApiError,
  uploadOrgImage,
  listMembers,
  addMember,
  removeMember,
  listCampaignMembers,
  addCampaignMember,
  removeCampaignMember,
  setCampaignPrimary,
  type OrgMember,
  type CampaignMember,
} from "@/lib/api";
import {
  type User,
  type Organization,
  type Post,
  type Campaign,
  type Stream,
  type StreamStatus,
  type OrgStatus,
  type StripeStatus,
} from "@/data/sample";

// ---- backend row shapes (as returned by /admin/*) ----
type ApiUser = {
  id: string; name: string | null; handle: string | null; email: string | null;
  role: User["role"]; status: User["status"]; verified: boolean;
  avatarUrl: string | null;
  joined: string; posts: number;
};
type ApiOrg = {
  id: string; name: string; country: string | null; type: string | null; status: OrgStatus;
  stripeAccountId: string | null; chargesEnabled: boolean; payoutsEnabled: boolean;
  appliedAt: string; campaigns: number; raisedCents: number | string;
  logoUrl: string | null; heroUrl: string | null;
};
type ApiCampaign = {
  id: string; title: string; charityId: string; charityName: string;
  goalCents: number | string; raisedCents: number | string; currency: string;
  status: string; isPrimary?: boolean; createdAt: string;
};
type ApiPost = {
  id: string; caption: string | null; createdAt: string; likes: number; comments: number;
  author: string | null; handle: string | null; reports: number;
  imageUrl: string | null; mediaType: "image" | "video" | null;
  boosted?: boolean;
};
type ApiStream = {
  id: string; title: string; status: StreamStatus;
  hostName: string | null; hostHandle: string | null;
  viewers: number | string; startedAt: string; endedAt: string | null;
};

// ---- mappers (backend row -> console type) ----
function dateOnly(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? String(iso) : d.toISOString().slice(0, 10);
}
function deriveStripe(o: ApiOrg): StripeStatus {
  if (o.chargesEnabled && o.payoutsEnabled) return "active";
  if (o.stripeAccountId) return "onboarding";
  return "none";
}
function mapUser(u: ApiUser): User {
  return {
    id: u.id,
    name: u.name ?? "—",
    handle: u.handle ?? "",
    email: u.email ?? "",
    role: u.role,
    status: u.status,
    verified: !!u.verified,
    avatarUrl: u.avatarUrl ?? null,
    posts: Number(u.posts ?? 0),
    joined: dateOnly(u.joined),
  };
}
function mapOrg(o: ApiOrg): Organization {
  return {
    id: o.id,
    name: o.name,
    country: o.country ?? "",
    type: o.type ?? "",
    status: o.status,
    stripe: deriveStripe(o),
    raisedCents: Number(o.raisedCents ?? 0),
    campaigns: Number(o.campaigns ?? 0),
    appliedAt: dateOnly(o.appliedAt),
    stripeAccountId: o.stripeAccountId,
    chargesEnabled: !!o.chargesEnabled,
    payoutsEnabled: !!o.payoutsEnabled,
    logoUrl: o.logoUrl ?? null,
    heroUrl: o.heroUrl ?? null,
    // No Postgres source for Connect requirements yet → empty (the drawer hides them).
    requirements: [],
  };
}
function mapCampaign(c: ApiCampaign): Campaign {
  return {
    id: c.id,
    title: c.title,
    charityId: c.charityId,
    charityName: c.charityName,
    goalCents: Number(c.goalCents ?? 0),
    raisedCents: Number(c.raisedCents ?? 0),
    currency: c.currency || "USD",
    status: c.status,
    isPrimary: !!c.isPrimary,
    createdAt: dateOnly(c.createdAt),
  };
}
function mapStream(s: ApiStream): Stream {
  return {
    id: s.id,
    title: s.title,
    status: s.status,
    host: s.hostName ?? "—",
    hostHandle: s.hostHandle ?? "",
    viewers: Number(s.viewers ?? 0),
    startedAt: s.startedAt,
    endedAt: s.endedAt,
  };
}
function mapPost(p: ApiPost): Post {
  return {
    id: p.id,
    author: p.author ?? "—",
    handle: p.handle ?? "",
    caption: p.caption ?? "",
    image: p.imageUrl ?? "",
    mediaType: p.mediaType ?? null,
    boosted: p.boosted ?? false,
    likes: Number(p.likes ?? 0),
    comments: Number(p.comments ?? 0),
    reports: Number(p.reports ?? 0),
    status: "live", // backend hard-deletes; a listed post is live
    createdAt: dateOnly(p.createdAt),
  };
}

export type { OrgMember, CampaignMember } from "@/lib/api";

export type CreateOrgInput = { name: string; country?: string; type?: string; status?: OrgStatus };
export type CreateUserInput = { email: string; password: string; name: string; role?: User["role"] };
export type CreateCampaignInput = {
  charityId: string; title: string; goalCents: number; currency?: string; story?: string;
};
export type UpdateCampaignInput = {
  title?: string; story?: string; goalCents?: number; raisedCents?: number; currency?: string; status?: string;
};

// What POST /admin/organizations/:id/approve returns: the new status plus the
// Stripe Connect onboarding link the backend minted (null if Stripe was
// unreachable — approval still succeeds, see onboardingError).
export type ApproveResult = {
  id: string;
  status: OrgStatus;
  stripeAccountId: string | null;
  onboardingUrl: string | null;
  onboardingError: string | null;
};

// The submitted application for a pending org (GET /admin/organizations/:id/application).
export type OrgApplication = {
  id: string;
  payload: Record<string, any>;
  documentKey: string | null;
  submittedAt: string;
};

type AdminData = {
  users: User[];
  organizations: Organization[];
  campaigns: Campaign[];
  posts: Post[];
  streams: Stream[];
  loading: boolean;
  /** A fetch failed (e.g. backend unreachable / unauthorized); data is unreliable. */
  error: string | null;
  /** True once everything loaded cleanly and there's no data yet. */
  empty: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
  // Org moderation (maps to approve/reject). Approving returns the Stripe
  // onboarding link the backend minted; rejecting resolves to void.
  updateOrg: (id: string, patch: Partial<Organization>) => Promise<ApproveResult | void>;
  // Fetch the submitted application (payload + document key) for review.
  getApplication: (id: string) => Promise<OrgApplication | null>;
  // Kept for the Organizations drawer's interface; requirements aren't in Postgres yet.
  completeRequirement: (id: string, label: string) => Promise<void>;
  // Post moderation (removed -> hard delete; keep/restore aren't persisted server-side).
  updatePost: (id: string, patch: Partial<Post>) => Promise<void>;
  boostPost: (id: string, boosted: boolean) => Promise<void>;
  createOrg: (input: CreateOrgInput) => Promise<void>;
  setOrgImage: (id: string, kind: "logo" | "hero", file: File | null) => Promise<void>;
  createUser: (input: CreateUserInput) => Promise<void>;
  setUserStatus: (id: string, status: "active" | "suspended") => Promise<void>;
  createCampaign: (input: CreateCampaignInput) => Promise<void>;
  updateCampaign: (id: string, patch: UpdateCampaignInput) => Promise<void>;
  /** Mark a campaign as its charity's MAIN campaign (the default Give target). */
  setCampaignPrimary: (id: string) => Promise<void>;
  listMembers: (orgId: string) => Promise<OrgMember[]>;
  addMember: (orgId: string, userId: string, role: "owner" | "admin" | "supporter") => Promise<void>;
  removeMember: (orgId: string, userId: string) => Promise<void>;
  listCampaignMembers: (campaignId: string) => Promise<CampaignMember[]>;
  addCampaignMember: (campaignId: string, userId: string, role: "admin" | "supporter") => Promise<void>;
  removeCampaignMember: (campaignId: string, userId: string) => Promise<void>;
};

const Ctx = createContext<AdminData | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [streams, setStreams] = useState<Stream[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [u, o, c, p, s] = await Promise.all([
        api.get<{ users: ApiUser[] }>("/admin/users"),
        api.get<{ organizations: ApiOrg[] }>("/admin/organizations"),
        api.get<{ campaigns: ApiCampaign[] }>("/admin/campaigns"),
        api.get<{ posts: ApiPost[] }>("/admin/posts"),
        api.get<{ streams: ApiStream[] }>("/admin/streams"),
      ]);
      setUsers(u.users.map(mapUser));
      setOrganizations(o.organizations.map(mapOrg));
      setCampaigns(c.campaigns.map(mapCampaign));
      setPosts(p.posts.map(mapPost));
      setStreams(s.streams.map(mapStream));
      setLoaded(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load data from the backend.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const value = useMemo<AdminData>(() => {
    const updateOrg = async (id: string, patch: Partial<Organization>): Promise<ApproveResult | void> => {
      if (patch.status === "approved") {
        const r = await api.post<ApproveResult>(`/admin/organizations/${id}/approve`);
        await load();
        return r;
      }
      if (patch.status === "rejected") {
        await api.post(`/admin/organizations/${id}/reject`);
        await load();
        return;
      }
      // other fields (e.g. derived stripe) aren't independently writable
    };

    const getApplication = async (id: string): Promise<OrgApplication | null> => {
      const r = await api.get<{ application: OrgApplication | null }>(`/admin/organizations/${id}/application`);
      return r.application;
    };

    // Connect requirements aren't modeled in Postgres yet; no-op keeps the drawer's API.
    const completeRequirement = async () => {};

    const updatePost = async (id: string, patch: Partial<Post>) => {
      if (patch.status === "removed") {
        await api.del(`/admin/posts/${id}`);
        await load();
      }
      // keep (reports:0) / restore (status:live) have no backend endpoint yet.
    };

    const boostPost = async (id: string, boosted: boolean) => {
      await api.post(`/admin/posts/${id}/boost`, { boosted });
      await load();
    };

    const createOrg = async (input: CreateOrgInput) => {
      await api.post("/admin/organizations", input);
      await load();
    };

    const setOrgImage = async (id: string, kind: "logo" | "hero", file: File | null) => {
      await uploadOrgImage(id, kind, file);
      await load();
    };

    const createUser = async (input: CreateUserInput) => {
      await api.post("/admin/users", input);
      await load();
    };

    const setUserStatus = async (id: string, status: "active" | "suspended") => {
      await api.post(`/admin/users/${id}/status`, { status });
      await load();
    };

    const createCampaign = async (input: CreateCampaignInput) => {
      await api.post("/admin/campaigns", input);
      await load();
    };

    const updateCampaign = async (id: string, patch: UpdateCampaignInput) => {
      await api.post(`/admin/campaigns/${id}`, patch);
      await load();
    };

    const setCampaignPrimaryFn = async (id: string) => {
      await setCampaignPrimary(id);
      await load();
    };

    const listMembersFn = async (orgId: string) => (await listMembers(orgId)).members;
    const addMemberFn = async (orgId: string, userId: string, role: "owner" | "admin" | "supporter") => {
      await addMember(orgId, userId, role);
    };
    const removeMemberFn = async (orgId: string, userId: string) => {
      await removeMember(orgId, userId);
    };

    const listCampaignMembersFn = async (campaignId: string) => (await listCampaignMembers(campaignId)).members;
    const addCampaignMemberFn = async (campaignId: string, userId: string, role: "admin" | "supporter") => {
      await addCampaignMember(campaignId, userId, role);
    };
    const removeCampaignMemberFn = async (campaignId: string, userId: string) => {
      await removeCampaignMember(campaignId, userId);
    };

    const empty =
      loaded && !error && users.length === 0 && organizations.length === 0 && campaigns.length === 0 && posts.length === 0;

    // Stable display order (newest first) regardless of backend ordering.
    const byJoined = [...users].sort((a, b) => (a.joined < b.joined ? 1 : -1));
    const byApplied = [...organizations].sort((a, b) => (a.appliedAt < b.appliedAt ? 1 : -1));
    const byCreatedC = [...campaigns].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    const byCreatedP = [...posts].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    return {
      users: byJoined,
      organizations: byApplied,
      campaigns: byCreatedC,
      posts: byCreatedP,
      streams,
      loading,
      error,
      empty,
      refreshing,
      refresh: load,
      updateOrg,
      getApplication,
      completeRequirement,
      updatePost,
      boostPost,
      createOrg,
      setOrgImage,
      createUser,
      setUserStatus,
      createCampaign,
      updateCampaign,
      setCampaignPrimary: setCampaignPrimaryFn,
      listMembers: listMembersFn,
      addMember: addMemberFn,
      removeMember: removeMemberFn,
      listCampaignMembers: listCampaignMembersFn,
      addCampaignMember: addCampaignMemberFn,
      removeCampaignMember: removeCampaignMemberFn,
    };
  }, [users, organizations, campaigns, posts, streams, loading, error, refreshing, loaded, load]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdminData(): AdminData {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdminData must be used within DataProvider");
  return v;
}
