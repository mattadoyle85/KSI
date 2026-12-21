import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, X, AlertTriangle, Loader2, Megaphone, Check, Pencil, Star, Users, Search, Link2, UserPlus } from "lucide-react";
import { DataTable, type TableColumn } from "@/components/premium/data-table";
import { Avatar, Badge, money } from "@/components/ui/bits";
import { useAdminData } from "@/data/store";
import type { CampaignMember } from "@/lib/api";
import { type Campaign } from "@/data/sample";

const statusTone: Record<string, "green" | "amber" | "neutral"> = {
  active: "green",
  paused: "amber",
  ended: "neutral",
};

function pct(raised: number, goal: number) {
  if (!goal) return 0;
  return Math.min(100, Math.round((raised / goal) * 100));
}

export function CampaignsPage() {
  const { campaigns, organizations } = useAdminData();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);

  const columns = useMemo<TableColumn<Campaign>[]>(
    () => [
      {
        key: "title",
        header: "Campaign",
        sortable: true,
        width: "34%",
        cell: (c) => (
          <div className="flex min-w-0 items-center gap-2">
            <div className="min-w-0">
              <div className="truncate font-medium">{c.title}</div>
              <div className="truncate text-xs text-muted-foreground">{c.charityName}</div>
            </div>
            {c.isPrimary ? (
              <Badge tone="blue" icon={<Star />}>Main</Badge>
            ) : null}
          </div>
        ),
      },
      {
        key: "raisedCents",
        header: "Raised / Goal",
        sortable: true,
        width: "30%",
        cell: (c) => (
          <div className="min-w-0">
            <div className="tabular-nums text-sm">
              {money(c.raisedCents)} <span className="text-muted-foreground">/ {money(c.goalCents)}</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${pct(c.raisedCents, c.goalCents)}%` }} />
            </div>
          </div>
        ),
      },
      { key: "status", header: "Status", cell: (c) => <Badge tone={statusTone[c.status] ?? "neutral"}>{c.status}</Badge> },
      { key: "createdAt", header: "Created", sortable: true, align: "right", cell: (c) => <span className="text-muted-foreground">{c.createdAt}</span> },
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          {campaigns.length} campaign{campaigns.length === 1 ? "" : "s"} across {organizations.length} organization
          {organizations.length === 1 ? "" : "s"}
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          disabled={organizations.length === 0}
          title={organizations.length === 0 ? "Create an organization first" : "Create a campaign"}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          <Plus className="size-4" /> New campaign
        </button>
      </div>

      <DataTable
        data={campaigns}
        columns={columns}
        getRowId={(c) => c.id}
        height={560}
        onRowClick={(c) => setEditing(c)}
        emptyState="No campaigns yet. Create one, or seed the backend."
      />

      {creating ? <NewCampaignModal onClose={() => setCreating(false)} /> : null}
      {editing ? <EditCampaignModal campaign={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function EditCampaignModal({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const { updateCampaign, setCampaignPrimary } = useAdminData();
  const [title, setTitle] = useState(campaign.title);
  const [goal, setGoal] = useState(String(campaign.goalCents / 100));
  const [raised, setRaised] = useState(String(campaign.raisedCents / 100));
  const [currency, setCurrency] = useState(campaign.currency || "USD");
  const [status, setStatus] = useState<string>(campaign.status);
  const [busy, setBusy] = useState(false);
  const [primaryBusy, setPrimaryBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mark this campaign as the charity's main (Give-button) target. The store
  // refetches after the call, so the table's "Main" badge moves to this row and
  // off the charity's previous main campaign; close once it succeeds.
  const makePrimary = async () => {
    setPrimaryBusy(true);
    setError(null);
    try {
      await setCampaignPrimary(campaign.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not set the main campaign.");
    } finally {
      setPrimaryBusy(false);
    }
  };

  const submit = async () => {
    const goalNum = Number(goal);
    const raisedNum = Number(raised);
    if (!title.trim()) return setError("Give the campaign a title.");
    if (!Number.isFinite(goalNum) || goalNum <= 0) return setError("Enter a goal amount greater than 0.");
    if (!Number.isFinite(raisedNum) || raisedNum < 0) return setError("Raised must be 0 or more.");
    setBusy(true);
    setError(null);
    try {
      await updateCampaign(campaign.id, {
        title: title.trim(),
        goalCents: Math.round(goalNum * 100),
        raisedCents: Math.round(raisedNum * 100),
        currency,
        status,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the campaign.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button aria-label="Close" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-xl">
        <div className="mb-1 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pencil className="size-5 text-primary" />
            <h2 className="text-lg font-semibold">Edit campaign</h2>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="size-5" />
          </button>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">{campaign.charityName}</p>

        <div className="flex flex-col gap-3">
          <Field label="Title">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </Field>
          <div className="flex gap-3">
            <Field label="Goal" className="flex-1">
              <input
                type="number"
                min={1}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </Field>
            <Field label="Currency" className="w-28">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              >
                {["USD", "GBP", "EUR"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Already raised">
            <input
              type="number"
              min={0}
              value={raised}
              onChange={(e) => setRaised(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
            <span className="mt-1 block text-[11px] text-muted-foreground">
              Set a starting amount already achieved. Live donations add on top of this.
            </span>
          </Field>
          <Field label="Status">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            >
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="ended">Ended</option>
            </select>
          </Field>

          <div className="rounded-lg border border-border px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Star className="size-4 text-primary" /> Main campaign
                {campaign.isPrimary ? <Badge tone="blue" icon={<Star />}>Main</Badge> : null}
              </div>
              {campaign.isPrimary ? (
                <span className="text-xs text-muted-foreground">This is the main campaign</span>
              ) : (
                <button
                  type="button"
                  onClick={() => void makePrimary()}
                  disabled={primaryBusy || busy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-60"
                >
                  {primaryBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Star className="size-3.5" />} Set as main
                </button>
              )}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              The main campaign receives donations from the Give button on connected people's posts.
            </p>
          </div>

          <CampaignMembers campaignId={campaign.id} />

          {error ? (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" /> {error}
            </div>
          ) : null}

          <div className="mt-1 flex justify-end gap-2">
            <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted">
              Cancel
            </button>
            <button
              onClick={() => void submit()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Save changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Capitalize a membership role for display: admin → Admin, supporter → Supporter.
function roleLabel(role: CampaignMember["membershipRole"]): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function CampaignMembers({ campaignId }: { campaignId: string }) {
  const { users, listCampaignMembers, addCampaignMember, removeCampaignMember } = useAdminData();
  const [members, setMembers] = useState<CampaignMember[] | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null); // userId being mutated

  const reload = useCallback(async () => {
    try {
      setMembers(await listCampaignMembers(campaignId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load members.");
    }
  }, [campaignId, listCampaignMembers]);

  useEffect(() => {
    setMembers(null);
    setError(null);
    setQ("");
    void reload();
  }, [campaignId, reload]);

  const linkedIds = new Set((members ?? []).map((m) => m.id));
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return users
      .filter((u) => !linkedIds.has(u.id))
      .filter(
        (u) =>
          u.name.toLowerCase().includes(t) ||
          u.handle.toLowerCase().includes(t) ||
          u.email.toLowerCase().includes(t),
      )
      .slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, users, members]);

  const add = async (userId: string, role: "admin" | "supporter") => {
    setBusy(userId);
    setError(null);
    try {
      await addCampaignMember(campaignId, userId, role);
      setQ("");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add the user.");
    } finally {
      setBusy(null);
    }
  };
  const remove = async (userId: string) => {
    setBusy(userId);
    setError(null);
    try {
      await removeCampaignMember(campaignId, userId);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove the user.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section>
      <div className="mb-2 flex items-center gap-2 text-sm font-medium">
        <Users className="size-4 text-primary" /> Members
      </div>
      {members === null ? (
        <div className="flex items-center gap-2 rounded-xl border border-border px-3 py-4 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading members…
        </div>
      ) : members.length === 0 ? (
        <div className="rounded-xl border border-border px-3 py-3 text-sm text-muted-foreground">
          No one is linked to this campaign yet — add someone below.
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
              <Avatar name={m.name ?? m.email ?? "?"} size={28} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{m.name ?? "—"}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {m.handle ? `@${m.handle}` : ""}{m.handle && m.email ? " · " : ""}{m.email ?? ""}
                </div>
              </div>
              <Badge tone="neutral">{roleLabel(m.membershipRole)}</Badge>
              <button
                type="button"
                onClick={() => void add(m.id, m.membershipRole === "admin" ? "supporter" : "admin")}
                disabled={busy === m.id}
                title={m.membershipRole === "admin" ? "Switch to supporter (connected only)" : "Switch to admin (can manage content)"}
                className="rounded-lg border border-border px-2 py-1 text-xs font-medium hover:bg-muted disabled:opacity-60"
              >
                {m.membershipRole === "admin" ? "Make supporter" : "Make admin"}
              </button>
              <button
                type="button"
                onClick={() => void remove(m.id)}
                disabled={busy === m.id}
                aria-label={`Remove ${m.name ?? "member"}`}
                className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-60"
              >
                {busy === m.id ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Add a user */}
      <div className="mt-3">
        <div className="flex items-center gap-2 rounded-lg border border-border bg-card/40 px-3">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Add a user by name, handle or email…"
            className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        {matches.length > 0 ? (
          <ul className="mt-1 flex flex-col gap-1 rounded-lg border border-border p-1">
            {matches.map((u) => (
              <li key={u.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted">
                <Avatar name={u.name} src={u.avatarUrl} size={24} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{u.name}</div>
                  <div className="truncate text-xs text-muted-foreground">@{u.handle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void add(u.id, "admin")}
                  disabled={busy === u.id}
                  title="Admin — can manage this campaign's content"
                  className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-background disabled:opacity-60"
                >
                  <UserPlus className="size-3" /> Admin
                </button>
                <button
                  type="button"
                  onClick={() => void add(u.id, "supporter")}
                  disabled={busy === u.id}
                  title="Supporter — connected only; gets a Give button on their posts"
                  className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-background disabled:opacity-60"
                >
                  <Link2 className="size-3" /> Supporter
                </button>
              </li>
            ))}
          </ul>
        ) : q.trim() ? (
          <p className="mt-1 text-xs text-muted-foreground">No matching users.</p>
        ) : null}
      </div>

      {error ? (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertTriangle className="size-3.5 shrink-0" /> {error}
        </div>
      ) : null}

      <p className="mt-2 text-xs text-muted-foreground">
        Admin — can manage this campaign's content. Supporter — connected only; gets a Give button on their posts.
      </p>
    </section>
  );
}

function NewCampaignModal({ onClose }: { onClose: () => void }) {
  const { organizations, createCampaign } = useAdminData();
  const [charityId, setCharityId] = useState(organizations[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [story, setStory] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const goalNum = Number(goal);
    if (!charityId) return setError("Choose an organization.");
    if (!title.trim()) return setError("Give the campaign a title.");
    if (!Number.isFinite(goalNum) || goalNum <= 0) return setError("Enter a goal amount greater than 0.");
    setBusy(true);
    setError(null);
    try {
      await createCampaign({
        charityId,
        title: title.trim(),
        goalCents: Math.round(goalNum * 100),
        currency,
        story: story.trim() || undefined,
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the campaign.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button aria-label="Close" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="size-5 text-primary" />
            <h2 className="text-lg font-semibold">New campaign</h2>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <Field label="Organization">
            <select
              value={charityId}
              onChange={(e) => setCharityId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            >
              {organizations.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Title">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Clean water wells"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </Field>
          <div className="flex gap-3">
            <Field label="Goal" className="flex-1">
              <input
                type="number"
                min={1}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="5000"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </Field>
            <Field label="Currency" className="w-28">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              >
                {["USD", "GBP", "EUR"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Story (optional)">
            <textarea
              value={story}
              onChange={(e) => setStory(e.target.value)}
              rows={3}
              placeholder="What is this campaign raising for?"
              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </Field>

          {error ? (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" /> {error}
            </div>
          ) : null}

          <div className="mt-1 flex justify-end gap-2">
            <button onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted">
              Cancel
            </button>
            <button
              onClick={() => void submit()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Create campaign
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
