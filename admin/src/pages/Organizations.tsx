import { useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { DataTable, type TableColumn } from "@/components/premium/data-table";
import { Avatar, Badge, money } from "@/components/ui/bits";
import { organizations as seed, type Organization, type OrgStatus, type StripeStatus } from "@/data/sample";

const statusTone: Record<OrgStatus, "green" | "amber" | "red"> = { approved: "green", pending: "amber", rejected: "red" };
const stripeTone: Record<StripeStatus, "green" | "amber" | "red" | "neutral"> = {
  active: "green",
  onboarding: "amber",
  restricted: "red",
  none: "neutral",
};

export function OrganizationsPage() {
  const [orgs, setOrgs] = useState<Organization[]>(seed);

  const setStatus = (id: string, status: OrgStatus) =>
    setOrgs((prev) => prev.map((o) => (o.id === id ? { ...o, status, stripe: status === "approved" ? "onboarding" : o.stripe } : o)));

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
      { key: "type", header: "Type", width: "16%", cell: (o) => <span className="truncate text-muted-foreground">{o.type}</span> },
      { key: "status", header: "Status", cell: (o) => <Badge tone={statusTone[o.status]}>{o.status}</Badge> },
      { key: "stripe", header: "Stripe", cell: (o) => <Badge tone={stripeTone[o.stripe]}>{o.stripe}</Badge> },
      { key: "raisedCents", header: "Raised", sortable: true, align: "right", cell: (o) => <span className="tabular-nums">{o.raisedCents ? money(o.raisedCents) : "—"}</span> },
      { key: "campaigns", header: "Campaigns", align: "right", cell: (o) => <span className="tabular-nums">{o.campaigns}</span> },
      {
        key: "actions",
        header: "",
        width: "140px",
        align: "right",
        cell: (o) =>
          o.status === "pending" ? (
            <div className="flex justify-end gap-1.5">
              <button
                onClick={() => setStatus(o.id, "approved")}
                className="flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                <Check className="size-3" /> Approve
              </button>
              <button
                onClick={() => setStatus(o.id, "rejected")}
                className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted"
              >
                <X className="size-3" /> Reject
              </button>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">{o.appliedAt}</span>
          ),
      },
    ],
    [],
  );

  return <DataTable data={orgs} columns={columns} getRowId={(o) => o.id} height={520} />;
}
