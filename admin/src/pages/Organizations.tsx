import { useMemo, useState } from "react";
import { Check, X, ChevronRight, CreditCard, FileText, Link2, Send, AlertTriangle, CheckCircle2, Circle, Plus, Loader2 } from "lucide-react";
import { DataTable, type TableColumn } from "@/components/premium/data-table";
import { Avatar, Badge, money } from "@/components/ui/bits";
import { cn } from "@/lib/utils";
import { useAdminData } from "@/data/store";
import {
  type Organization,
  type OrgApplication,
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
  const { organizations: orgs, updateOrg, completeRequirement } = useAdminData();
  const [selId, setSelId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const selected = orgs.find((o) => o.id === selId) ?? null;

  const guard = (p: Promise<unknown>) =>
    void p.catch((e) => setError(e instanceof Error ? e.message : "That change could not be saved."));

  const setStatus = (id: string, status: OrgStatus) =>
    guard(updateOrg(id, { status, stripe: status === "approved" ? "onboarding" : "none" }));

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
            <Avatar name={o.name} size={32} />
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
          onClose={() => setSelId(null)}
          onApprove={() => setStatus(selected.id, "approved")}
          onReject={() => setStatus(selected.id, "rejected")}
          onMarkProvided={(label) => markProvided(selected.id, label)}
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

/** Only http(s) becomes a link: the address is whatever the applicant typed. */
function webLink(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Label above value, so long addresses and mission statements can wrap. */
function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="py-2 text-sm">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line break-words">
        {value || <span className="text-muted-foreground">Not provided</span>}
      </dd>
    </div>
  );
}

function ApplicationDetails({ application: a }: { application: OrgApplication | null }) {
  const href = a?.website ? webLink(a.website) : null;
  const country = a?.countryName && a.country ? `${a.countryName} (${a.country})` : (a?.countryName ?? a?.country);
  return (
    <section>
      <div className="mb-1 flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-medium">
          <FileText className="size-4 text-primary" /> Application
        </span>
        {a ? <span className="text-xs text-muted-foreground">Submitted {a.submittedAt}</span> : null}
      </div>
      {a ? (
        <dl className="divide-y divide-border rounded-xl border border-border px-3">
          <Detail label="Legal name" value={a.legalName} />
          <Detail label="Tax ID / registration number" value={a.taxId} />
          <Detail label="Country of registration" value={country} />
          <Detail label="Registered address" value={a.address} />
          <Detail label="Mission" value={a.mission} />
          <Detail label="Contact email" value={a.email} />
          <Detail label="Phone" value={a.phone} />
          <Detail
            label="Website"
            value={
              href ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  {a.website}
                </a>
              ) : (
                a.website
              )
            }
          />
          <Detail label="Registration document" value={a.documentAttached ? "Attached" : "Not attached"} />
        </dl>
      ) : (
        <div className="rounded-xl border border-border px-3 py-2.5 text-sm text-muted-foreground">
          No application on file for this organization.
        </div>
      )}
    </section>
  );
}

function OrgDrawer({
  org,
  onClose,
  onApprove,
  onReject,
  onMarkProvided,
}: {
  org: Organization;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
  onMarkProvided: (label: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const done = org.requirements.filter((r) => r.status === "complete").length;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://connect.stripe.com/setup/c/${org.stripeAccountId ?? "pending"}`);
    } catch {
      /* ignore */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button aria-label="Close" className="flex-1 bg-black/50" onClick={onClose} />
      <aside className="flex h-full w-[460px] max-w-full flex-col overflow-auto border-l border-border bg-background">
        <div className="flex items-start justify-between border-b border-border p-5">
          <div className="flex items-center gap-3">
            <Avatar name={org.name} size={40} />
            <div>
              <div className="font-semibold">{org.name}</div>
              <div className="text-xs text-muted-foreground">{org.type} · {org.country}</div>
            </div>
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-5">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <AlertTriangle className="size-3.5 shrink-0 text-gold" />
            Charges/payouts reflect the backend. Stripe Connect onboarding (requirements, hosted link) isn’t wired to this console yet.
          </div>

          {org.disabledReason ? (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" />
              Payouts paused: {org.disabledReason}
            </div>
          ) : null}

          <ApplicationDetails application={org.application} />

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
          </section>

          {/* Funding requirements */}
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

          {/* Actions */}
          <section className="flex flex-col gap-2">
            {org.status === "pending" ? (
              <div className="flex gap-2">
                <button onClick={onApprove} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90">
                  <Check className="size-4" /> Approve organization
                </button>
                <button onClick={onReject} className="flex items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted">
                  <X className="size-4" /> Reject
                </button>
              </div>
            ) : null}
            <div className="flex gap-2">
              <button onClick={copyLink} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2.5 text-sm font-medium hover:bg-muted">
                <Link2 className="size-4" /> {copied ? "Link copied" : "Copy onboarding link"}
              </button>
              <button className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2.5 text-sm font-medium hover:bg-muted">
                <Send className="size-4" /> Send reminder
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
