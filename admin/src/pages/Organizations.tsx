import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, X, ChevronRight, CreditCard, Link2, AlertTriangle, CheckCircle2, Circle, Plus, Loader2, FileText, Image as ImageIcon, Upload, Trash2, Users, Search, Crown, UserPlus } from "lucide-react";
import { DataTable, type TableColumn } from "@/components/premium/data-table";
import { Avatar, Badge, money } from "@/components/ui/bits";
import { cn } from "@/lib/utils";
import { useAdminData, type OrgApplication } from "@/data/store";
import type { OrgMember } from "@/lib/api";
import {
  type Organization,
  type OrgStatus,
  type StripeStatus,
  type ReqStatus,
} from "@/data/sample";

const statusTone: Record<OrgStatus, "green" | "amber" | "red"> = { approved: "green", pending: "amber", rejected: "red" };
const stripeTone: Record<StripeStatus, "green" | "amber" | "red" | "neutral"> = {
  active: "green",
  onboarding: "amber",
  restricted: "red",
  none: "neutral",
};
const statusIcon: Record<OrgStatus, React.ReactNode> = { approved: <Check />, pending: <AlertTriangle />, rejected: <X /> };
const stripeIcon: Record<StripeStatus, React.ReactNode> = { active: <Check />, onboarding: <AlertTriangle />, restricted: <X />, none: <Circle /> };
const reqTone: Record<ReqStatus, "green" | "amber" | "red" | "blue"> = {
  complete: "green",
  due: "amber",
  past_due: "red",
  pending: "blue",
};
const reqLabel: Record<ReqStatus, string> = {
  complete: "Complete",
  due: "Currently due",
  past_due: "Past due",
  pending: "Pending review",
};

function outstanding(o: Organization) {
  return o.requirements.filter((r) => r.status === "due" || r.status === "past_due").length;
}

export function OrganizationsPage() {
  const { organizations: orgs, updateOrg, completeRequirement, getApplication, setOrgImage } = useAdminData();
  const [selId, setSelId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  // The Stripe onboarding link the backend mints on approve is one-time; keep it
  // in memory for the org we just acted on so the drawer can offer it to copy.
  const [onboarding, setOnboarding] = useState<{ id: string; url: string | null; error: string | null } | null>(null);
  const selected = orgs.find((o) => o.id === selId) ?? null;

  const guard = (p: Promise<unknown>) =>
    void p.catch((e) => setError(e instanceof Error ? e.message : "That change could not be saved."));

  const setStatus = async (id: string, status: OrgStatus) => {
    setError(null);
    try {
      const res = await updateOrg(id, { status, stripe: status === "approved" ? "onboarding" : "none" });
      if (status === "approved" && res) {
        setOnboarding({ id, url: res.onboardingUrl, error: res.onboardingError });
        if (res.onboardingError) {
          setError(`Approved — but the Stripe onboarding link couldn't be created yet: ${res.onboardingError}`);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "That change could not be saved.");
    }
  };

  // Re-mint a fresh onboarding link for an already-approved org (approve is idempotent).
  const generateLink = async (id: string): Promise<string | null> => {
    const res = await updateOrg(id, { status: "approved" });
    const url = res?.onboardingUrl ?? null;
    setOnboarding({ id, url, error: res?.onboardingError ?? null });
    return url;
  };

  // Transactional (see store.completeRequirement) so concurrent edits don't clobber.
  const markProvided = (id: string, label: string) => guard(completeRequirement(id, label));

  const columns = useMemo<TableColumn<Organization>[]>(
    () => [
      {
        key: "name",
        header: "Organization",
        sortable: true,
        width: "24%",
        cell: (o) => (
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={o.name} src={o.logoUrl} size={32} />
            <div className="min-w-0">
              <div className="truncate font-medium">{o.name}</div>
              <div className="truncate text-xs text-muted-foreground">{o.country}</div>
            </div>
          </div>
        ),
      },
      { key: "type", header: "Type", width: "15%", cell: (o) => <span className="truncate text-muted-foreground">{o.type}</span> },
      { key: "status", header: "Status", cell: (o) => <Badge tone={statusTone[o.status]} icon={statusIcon[o.status]}>{o.status}</Badge> },
      { key: "stripe", header: "Stripe", cell: (o) => <Badge tone={stripeTone[o.stripe]} icon={stripeIcon[o.stripe]}>{o.stripe}</Badge> },
      {
        key: "funding",
        header: "Funding",
        cell: (o) =>
          o.payoutsEnabled ? (
            <Badge tone="green">Payouts on</Badge>
          ) : outstanding(o) > 0 ? (
            <Badge tone={o.requirements.some((r) => r.status === "past_due") ? "red" : "amber"}>{outstanding(o)} outstanding</Badge>
          ) : (
            <Badge tone="neutral">—</Badge>
          ),
      },
      { key: "raisedCents", header: "Raised", sortable: true, align: "right", cell: (o) => <span className="tabular-nums">{o.raisedCents ? money(o.raisedCents) : "—"}</span> },
      { key: "chev", header: "", width: "48px", align: "right", cell: () => <ChevronRight className="size-4 text-muted-foreground" /> },
    ],
    [],
  );

  return (
    <>
      {error ? (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" /> {error}
        </div>
      ) : null}
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm text-muted-foreground">{orgs.length} organization{orgs.length === 1 ? "" : "s"}</div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
        >
          <Plus className="size-4" /> New organization
        </button>
      </div>
      <DataTable data={orgs} columns={columns} getRowId={(o) => o.id} height={520} onRowClick={(o) => setSelId(o.id)} />
      {selected ? (
        <OrgDrawer
          org={selected}
          onClose={() => { setSelId(null); setOnboarding(null); }}
          onApprove={() => void setStatus(selected.id, "approved")}
          onReject={() => void setStatus(selected.id, "rejected")}
          onMarkProvided={(label) => markProvided(selected.id, label)}
          getApplication={getApplication}
          setOrgImage={setOrgImage}
          onboardingUrl={onboarding && onboarding.id === selected.id ? onboarding.url : null}
          onboardingError={onboarding && onboarding.id === selected.id ? onboarding.error : null}
          onGenerateLink={() => generateLink(selected.id)}
        />
      ) : null}
      {creating ? <NewOrgModal onClose={() => setCreating(false)} /> : null}
    </>
  );
}

function NewOrgModal({ onClose }: { onClose: () => void }) {
  const { createOrg } = useAdminData();
  const [name, setName] = useState("");
  const [country, setCountry] = useState("US");
  const [type, setType] = useState("");
  const [status, setStatus] = useState<OrgStatus>("approved");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!name.trim()) return setError("Give the organization a name.");
    setBusy(true);
    setError(null);
    try {
      await createOrg({ name: name.trim(), country: country.trim() || undefined, type: type.trim() || undefined, status });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the organization.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button aria-label="Close" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">New organization</h2>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex flex-col gap-3">
          <label>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Living River Church"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </label>
          <div className="flex gap-3">
            <label className="w-28">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Country</span>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="US"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="flex-1">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Type</span>
              <input
                value={type}
                onChange={(e) => setType(e.target.value)}
                placeholder="e.g. Relief / missions"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </label>
          </div>
          <label>
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Review status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrgStatus)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            >
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>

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
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Create organization
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function OrgImagery({
  org,
  setOrgImage,
}: {
  org: Organization;
  setOrgImage: (id: string, kind: "logo" | "hero", file: File | null) => Promise<void>;
}) {
  const [busy, setBusy] = useState<"logo" | "hero" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: "logo" | "hero", file: File | null) => {
    setBusy(kind);
    setError(null);
    try {
      await setOrgImage(org.id, kind, file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the image.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section>
      <div className="mb-2 flex items-center gap-2 text-sm font-medium">
        <ImageIcon className="size-4 text-primary" /> Imagery
      </div>
      <div className="flex gap-4">
        <div className="flex flex-col items-center gap-1.5">
          <div className="relative size-20 overflow-hidden rounded-2xl border border-border bg-muted">
            {org.logoUrl ? (
              <img src={org.logoUrl} alt="" className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center font-display text-xl text-muted-foreground">
                {org.name.charAt(0).toUpperCase()}
              </div>
            )}
            {busy === "logo" ? (
              <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                <Loader2 className="size-5 animate-spin" />
              </div>
            ) : null}
          </div>
          <span className="text-[11px] text-muted-foreground">Logo</span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="relative h-20 w-full overflow-hidden rounded-xl border border-border bg-muted">
            {org.heroUrl ? (
              <img src={org.heroUrl} alt="" className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center text-xs text-muted-foreground">
                No hero image
              </div>
            )}
            {busy === "hero" ? (
              <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                <Loader2 className="size-5 animate-spin" />
              </div>
            ) : null}
          </div>
          <span className="text-[11px] text-muted-foreground">Hero banner — shown across the top of the org in the app</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <ImageControls label="logo" busy={busy === "logo"} has={!!org.logoUrl} onPick={(f) => void run("logo", f)} onClear={() => void run("logo", null)} />
        <ImageControls label="hero" busy={busy === "hero"} has={!!org.heroUrl} onPick={(f) => void run("hero", f)} onClear={() => void run("hero", null)} />
      </div>

      {error ? (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertTriangle className="size-3.5 shrink-0" /> {error}
        </div>
      ) : null}
    </section>
  );
}

function ImageControls({
  label,
  busy,
  has,
  onPick,
  onClear,
}: {
  label: "logo" | "hero";
  busy: boolean;
  has: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  return (
    <div className="flex items-center gap-1.5">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-60"
      >
        <Upload className="size-3.5" /> {has ? `Replace ${label}` : `Upload ${label}`}
      </button>
      {has ? (
        <button
          type="button"
          disabled={busy}
          onClick={onClear}
          aria-label={`Remove ${label}`}
          className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-60"
        >
          <Trash2 className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

function OrgMembers({ orgId }: { orgId: string }) {
  const { users, listMembers, addMember, removeMember } = useAdminData();
  const [members, setMembers] = useState<OrgMember[] | null>(null); // null = loading
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null); // userId being mutated

  const reload = useCallback(async () => {
    try {
      setMembers(await listMembers(orgId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load members.");
    }
  }, [orgId, listMembers]);

  useEffect(() => {
    setMembers(null);
    setError(null);
    setQ("");
    void reload();
  }, [orgId, reload]);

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

  const add = async (userId: string, role: "owner" | "admin" | "supporter") => {
    setBusy(userId);
    setError(null);
    try {
      await addMember(orgId, userId, role);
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
      await removeMember(orgId, userId);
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
          No one is linked yet — add the organization's owner below.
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
              <Badge tone={m.membershipRole === "owner" ? "blue" : "neutral"} icon={m.membershipRole === "owner" ? <Crown /> : undefined}>
                {roleLabel(m.membershipRole)}
              </Badge>
              {m.membershipRole === "owner" ? null : (
                <button
                  type="button"
                  onClick={() => void add(m.id, m.membershipRole === "admin" ? "supporter" : "admin")}
                  disabled={busy === m.id}
                  title={m.membershipRole === "admin" ? "Switch to supporter (connected only)" : "Switch to admin (can manage content)"}
                  className="rounded-lg border border-border px-2 py-1 text-xs font-medium hover:bg-muted disabled:opacity-60"
                >
                  {m.membershipRole === "admin" ? "Make supporter" : "Make admin"}
                </button>
              )}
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
                  title="Admin — can manage this organization's content"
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
        Admin — can manage this organization's content. Supporter — connected only; gets a Give button on their posts.
        The owner (money path / payouts) is set behind the scenes, not here.
      </p>
    </section>
  );
}

// Capitalize a membership role for display: owner → Owner, admin → Admin, supporter → Supporter.
function roleLabel(role: OrgMember["membershipRole"]): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function OrgDrawer({
  org,
  onClose,
  onApprove,
  onReject,
  onMarkProvided,
  getApplication,
  setOrgImage,
  onboardingUrl,
  onboardingError,
  onGenerateLink,
}: {
  org: Organization;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
  onMarkProvided: (label: string) => void;
  getApplication: (id: string) => Promise<OrgApplication | null>;
  setOrgImage: (id: string, kind: "logo" | "hero", file: File | null) => Promise<void>;
  onboardingUrl: string | null;
  onboardingError: string | null;
  onGenerateLink: () => Promise<string | null>;
}) {
  const [copied, setCopied] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [app, setApp] = useState<OrgApplication | null | undefined>(undefined); // undefined = loading
  const done = org.requirements.filter((r) => r.status === "complete").length;

  // Load the submitted application for review whenever a different org opens.
  useEffect(() => {
    let alive = true;
    setApp(undefined);
    getApplication(org.id)
      .then((a) => { if (alive) setApp(a); })
      .catch(() => { if (alive) setApp(null); });
    return () => { alive = false; };
  }, [org.id, getApplication]);

  const handleCopy = async () => {
    setLinkBusy(true);
    try {
      let url = onboardingUrl;
      if (!url) url = await onGenerateLink(); // idempotent re-approve to mint a fresh one-time link
      if (url) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      /* surfaced via page-level error on approve; copy is best-effort */
    } finally {
      setLinkBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button aria-label="Close" className="flex-1 bg-black/50" onClick={onClose} />
      <aside className="glass-panel flex h-full w-[460px] max-w-full flex-col overflow-auto border-l border-border">
        <div className="flex items-start justify-between border-b border-border p-5">
          <div className="flex items-center gap-3">
            <Avatar name={org.name} size={40} />
            <div>
              <div className="font-display text-lg">{org.name}</div>
              <div className="text-xs text-muted-foreground">{org.type} · {org.country}</div>
            </div>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-5">
          {org.disabledReason ? (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" />
              Payouts paused: {org.disabledReason}
            </div>
          ) : null}

          {/* Logo + hero imagery */}
          <OrgImagery org={org} setOrgImage={setOrgImage} />
          <OrgMembers orgId={org.id} />

          {/* Submitted application (for review) */}
          <section>
            <div className="mb-1 flex items-center gap-2 text-sm font-medium">
              <FileText className="size-4 text-primary" /> Application
            </div>
            {app === undefined ? (
              <div className="flex items-center gap-2 rounded-xl border border-border px-3 py-4 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading application…
              </div>
            ) : app === null ? (
              <div className="rounded-xl border border-border px-3 py-3 text-sm text-muted-foreground">
                No application on file (created directly in the console).
              </div>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border px-3">
                {appRow("Legal name", app.payload.legalName)}
                {appRow("Type", app.payload.type)}
                {appRow("Tax ID / reg. no.", app.payload.taxId)}
                {appRow("Country", app.payload.countryName ?? app.payload.country)}
                {appRow("Registered address", app.payload.address)}
                {appRow("Mission", app.payload.mission)}
                {appRow("Contact email", app.payload.email)}
                {appRow("Phone", app.payload.phone)}
                {appRow("Website", app.payload.website)}
                <Row
                  label="Registration doc"
                  value={app.documentKey ? <span className="text-success-foreground">Attached</span> : <span className="text-muted-foreground">Not attached</span>}
                />
                <Row label="Submitted" value={<span className="text-xs text-muted-foreground">{new Date(app.submittedAt).toLocaleString()}</span>} />
              </div>
            )}
          </section>

          {/* Connect account */}
          <section>
            <div className="mb-1 flex items-center gap-2 text-sm font-medium">
              <CreditCard className="size-4 text-primary" /> Stripe Connect account
            </div>
            <div className="divide-y divide-border rounded-xl border border-border px-3">
              <Row label="Account ID" value={<span className="font-mono text-xs">{org.stripeAccountId ?? "Not created"}</span>} />
              <Row label="Review status" value={<Badge tone={statusTone[org.status]} icon={statusIcon[org.status]}>{org.status}</Badge>} />
              <Row label="Onboarding" value={<Badge tone={stripeTone[org.stripe]} icon={stripeIcon[org.stripe]}>{org.stripe}</Badge>} />
              <Row label="Charges enabled" value={org.chargesEnabled ? <span className="text-success-foreground">Yes</span> : "No"} />
              <Row label="Payouts enabled" value={org.payoutsEnabled ? <span className="text-success-foreground">Yes</span> : "No"} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Approving an organization creates its Stripe Connect account and an onboarding link. The org finishes onboarding in Stripe; charges turn on automatically once Stripe clears it.
            </p>
          </section>

          {/* Funding requirements (only when the backend supplies them) */}
          {org.requirements.length > 0 ? (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium">Funding requirements</span>
                <span className="text-xs text-muted-foreground">{done}/{org.requirements.length} complete</span>
              </div>
              <ul className="flex flex-col gap-2">
                {org.requirements.map((r) => (
                  <li key={r.label} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5">
                    {r.status === "complete" ? (
                      <CheckCircle2 className="size-4 shrink-0 text-success-foreground" />
                    ) : (
                      <span className={cn("size-2 shrink-0 rounded-full", r.status === "past_due" ? "bg-destructive" : r.status === "pending" ? "bg-accent" : "bg-gold")} />
                    )}
                    <span className="min-w-0 flex-1 truncate text-sm">{r.label}</span>
                    {r.status === "complete" ? (
                      <Badge tone={reqTone[r.status]}>{reqLabel[r.status]}</Badge>
                    ) : (
                      <button onClick={() => onMarkProvided(r.label)} className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted">
                        Mark provided
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Actions */}
          <section className="flex flex-col gap-2">
            {org.status === "pending" ? (
              <div className="flex gap-2">
                <button onClick={onApprove} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90">
                  <Check className="size-4" /> Approve &amp; enable Stripe
                </button>
                <button onClick={onReject} className="flex items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted">
                  <X className="size-4" /> Reject
                </button>
              </div>
            ) : null}
            {org.status === "approved" ? (
              <>
                <button
                  onClick={handleCopy}
                  disabled={linkBusy}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-60"
                >
                  {linkBusy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}{" "}
                  {copied ? "Link copied" : "Copy Stripe onboarding link"}
                </button>
                {onboardingError ? (
                  <p className="text-xs text-destructive">Stripe link unavailable: {onboardingError}</p>
                ) : (
                  <p className="text-xs text-muted-foreground">Share this one-time link with the organization to finish Stripe onboarding.</p>
                )}
              </>
            ) : null}
          </section>
        </div>
      </aside>
    </div>
  );
}

// Render an application field row, skipping blanks.
function appRow(label: string, value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  return <Row key={label} label={label} value={<span className="max-w-[60%] text-right">{String(value)}</span>} />;
}
